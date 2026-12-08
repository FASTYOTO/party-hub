// Moteur de jeu : la boîte à outils ("ctx") reçue par chaque jeu dans run(ctx).
// Un jeu est une simple fonction async qui enchaîne des étapes :
//   const reponses = await ctx.ask({ ... });   // demande quelque chose aux téléphones
//   await ctx.wait(8, { type: 'cards', ... });  // affiche quelque chose sur l'écran principal
// Voir server/games/_modele.js pour la liste complète des vues disponibles.

class AbortError extends Error {
  constructor() {
    super('Partie interrompue');
    this.name = 'AbortError';
  }
}

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Nettoie une réponse reçue d'un téléphone selon le type de vue demandée.
// Retourne undefined si la réponse est invalide (elle est alors ignorée).
function sanitize(view, value) {
  switch (view.type) {
    case 'text': {
      if (typeof value !== 'string') return undefined;
      const text = value.replace(/\s+/g, ' ').trim().slice(0, view.maxLength || 80);
      return text || undefined;
    }
    case 'choice': {
      const ok = (view.options || []).some((o) => o.value === value);
      return ok ? value : undefined;
    }
    case 'number': {
      const n = Number(value);
      if (!Number.isFinite(n)) return undefined;
      const min = view.min ?? -Infinity;
      const max = view.max ?? Infinity;
      return Math.min(max, Math.max(min, Math.round(n)));
    }
    case 'draw': {
      if (!value || typeof value.image !== 'string') return undefined;
      if (!value.image.startsWith('data:image/') || value.image.length > 3e6) return undefined;
      const text = typeof value.text === 'string' ? value.text.trim().slice(0, view.textMaxLength || 60) : '';
      return { image: value.image, text };
    }
    case 'photo': {
      // Photo prise avec le téléphone (déjà réduite côté client).
      const img = value?.image;
      if (typeof img !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(img) || img.length > 3e6) return undefined;
      return { image: img };
    }
    case 'meme': {
      const clean = (t) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, view.maxLength || 70) : '');
      const top = clean(value?.top);
      const bottom = clean(value?.bottom);
      return top || bottom ? { top, bottom } : undefined;
    }
    case 'stroke': {
      // Un seul trait : liste de points [x, y] entre 0 et 1.
      const pts = value?.points;
      if (!Array.isArray(pts) || pts.length === 0 || pts.length > 400) return undefined;
      const clamp = (n) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;
      const points = [];
      for (const pt of pts) {
        if (!Array.isArray(pt) || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return undefined;
        points.push([clamp(pt[0]), clamp(pt[1])]);
      }
      return { points };
    }
    default:
      return value;
  }
}

class GameContext {
  constructor(room, game) {
    this.room = room;
    this.game = game;
    this.aborted = false;
    this.roster = room.activePlayers().map((p) => p.id); // joueurs présents au lancement
    this.score = Object.fromEntries(this.roster.map((id) => [id, 0]));
    this.lastShownScore = { ...this.score };
    this.state = {}; // espace libre pour le jeu
    this._seq = 0;
    this._uid = Math.random().toString(36).slice(2, 8);
    this._asks = new Map(); // askId -> handler
    this._skippers = new Set();
    this._timers = new Set();
    this._rejecters = new Set();
  }

  // ---------- Joueurs ----------

  /** Joueurs de la partie (ceux présents au lancement et toujours dans la salle). */
  get players() {
    return this.roster.map((id) => this.room.players.get(id)).filter(Boolean).map(publicPlayer);
  }

  playerById(id) {
    const p = this.room.players.get(id);
    return p ? publicPlayer(p) : null;
  }

  // ---------- Affichage ----------

  /** Change l'écran principal. */
  host(view) {
    this._check();
    this.room.setHostView(view);
  }

  /** Change l'écran d'un téléphone. */
  player(id, view) {
    this._check();
    this.room.setPlayerView(id, view);
  }

  /** Change l'écran de tous les téléphones (view peut être une fonction (joueur) => vue). */
  everyone(view) {
    for (const p of this.players) {
      const v = typeof view === 'function' ? view(p) : view;
      if (v) this.player(p.id, v); // null = on ne touche pas à l'écran de ce joueur
    }
  }

  // ---------- Étapes ----------

  /**
   * Pose une question aux téléphones et attend les réponses.
   * @param {object} o
   * @param {Array}    [o.players]  joueurs concernés (défaut : tous)
   * @param {object|Function} o.view vue téléphone, ou (joueur) => vue (null = ce joueur ne répond pas)
   * @param {object|Function} [o.host] vue de l'écran principal pendant l'attente
   * @param {number}   [o.time=60]  secondes avant la fin automatique (0 = pas de limite)
   * @param {string}   [o.doneText] message affiché sur le téléphone après réponse
   * @param {boolean}  [o.first=false] terminer dès la première réponse (menu partagé)
   * @returns {Promise<Object<string, any>>} { idJoueur: réponse }
   */
  ask({ players = this.players, view, host, time = 60, doneText, first = false } = {}) {
    this._check();
    return new Promise((resolve, reject) => {
      const askId = `${this._uid}-${++this._seq}`; // unique même d'une partie à l'autre
      const deadline = time ? Date.now() + time * 1000 : null;
      const answers = {};
      const views = new Map();
      for (const p of players) {
        const v = typeof view === 'function' ? view(p) : view;
        if (v) views.set(p.id, { ...v, askId, deadline });
      }

      const showHost = () => {
        if (!host) return;
        const base = typeof host === 'function' ? host(answers) : host;
        this.room.setHostView({
          ...base,
          deadline,
          progress: [...views.keys()].map((id) => {
            const p = this.room.players.get(id);
            return p && { ...publicPlayer(p), done: id in answers };
          }).filter(Boolean),
        });
      };

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        this._timers.delete(timer);
        this._asks.delete(askId);
        this._skippers.delete(finish);
        this._rejecters.delete(rejecter);
        resolve(answers);
      };
      const rejecter = (err) => {
        finished = true;
        clearTimeout(timer);
        reject(err);
      };

      const allDone = () =>
        [...views.keys()].every((id) => id in answers || !this.room.players.get(id)?.connected);

      this._asks.set(askId, {
        receive: (playerId, value) => {
          const v = views.get(playerId);
          if (!v || playerId in answers) return;
          const clean = sanitize(v, value);
          if (clean === undefined) return;
          answers[playerId] = clean;
          this._remember(v, clean, playerId);
          this.room.setPlayerView(playerId, { type: 'wait', title: 'Réponse envoyée !', text: doneText || 'On attend les autres…' });
          showHost();
          if (first || allDone()) finish(); // first : la première réponse suffit
        },
        check: () => { if (allDone()) finish(); },
      });
      this._skippers.add(finish);
      this._rejecters.add(rejecter);
      const timer = deadline ? setTimeout(finish, time * 1000 + 300) : null;
      if (timer) this._timers.add(timer);

      for (const [id, v] of views) this.room.setPlayerView(id, v);
      showHost();
      if (views.size === 0) finish();
    });
  }

  /**
   * Affiche (optionnellement) une vue sur l'écran principal et attend.
   * L'hôte peut passer l'attente avec le bouton "Suivant".
   */
  wait(seconds, hostView) {
    this._check();
    const deadline = Date.now() + seconds * 1000;
    if (hostView) this.room.setHostView({ ...hostView, deadline, skippable: true });
    return new Promise((resolve, reject) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        this._timers.delete(timer);
        this._skippers.delete(finish);
        this._rejecters.delete(rejecter);
        resolve();
      };
      const rejecter = (err) => {
        finished = true;
        clearTimeout(timer);
        reject(err);
      };
      const timer = setTimeout(finish, seconds * 1000);
      this._timers.add(timer);
      this._skippers.add(finish);
      this._rejecters.add(rejecter);
    });
  }

  // ---------- Score ----------

  addPoints(playerId, points) {
    if (playerId in this.score) this.score[playerId] += points;
  }

  /** Classement trié : [{ id, name, color, avatar, score, delta, rank }] */
  ranking() {
    const list = this.players
      .map((p) => ({ ...p, score: this.score[p.id] || 0, delta: (this.score[p.id] || 0) - (this.lastShownScore[p.id] || 0) }))
      .sort((a, b) => b.score - a.score);
    list.forEach((p, i) => { p.rank = i > 0 && list[i - 1].score === p.score ? list[i - 1].rank : i + 1; });
    return list;
  }

  /** Affiche le classement sur l'écran principal et sur chaque téléphone. */
  async showScores({ title = 'Classement', seconds = 7 } = {}) {
    const ranking = this.ranking();
    for (const p of ranking) {
      this.player(p.id, { type: 'wait', title: `${p.rank}${p.rank === 1 ? 'er' : 'e'} place`, text: `${p.score} points` + (p.delta ? ` (+${p.delta})` : '') });
    }
    await this.wait(seconds, { type: 'scores', title, scores: ranking });
    this.lastShownScore = { ...this.score };
  }

  // ---------- Mémoire de la soirée ----------

  /**
   * Toutes les réponses écrites dans la salle depuis son ouverture (tous jeux confondus),
   * par les joueurs de cette partie : [{ text, prompt, author, game }].
   * Une vue peut ne pas être mémorisée avec { remember: false }.
   */
  get archive() {
    return this.room.archive.filter((a) => this.roster.includes(a.author));
  }

  _remember(view, value, playerId) {
    if (view.remember === false) return;
    const text = view.type === 'text' ? value : view.type === 'draw' ? value.text : null;
    if (!text || text.length < 3) return;
    this.room.archive.push({ text, prompt: view.rememberPrompt || view.text || view.title || '', author: playerId, game: this.game.name });
    if (this.room.archive.length > 300) this.room.archive.shift();
  }

  // ---------- Outils ----------

  shuffle(arr) { return shuffle(arr); }
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  /** Tire n éléments différents au hasard. */
  sample(arr, n) { return shuffle(arr).slice(0, n); }

  // ---------- Interne (utilisé par la salle) ----------

  _receive(playerId, askId, value) {
    this._asks.get(askId)?.receive(playerId, value);
  }

  _playersChanged() {
    for (const a of [...this._asks.values()]) a.check();
  }

  _skip() {
    for (const s of [...this._skippers]) s();
  }

  _abort() {
    if (this.aborted) return;
    this.aborted = true;
    for (const t of this._timers) clearTimeout(t);
    for (const r of [...this._rejecters]) r(new AbortError());
    this._asks.clear();
    this._skippers.clear();
    this._rejecters.clear();
  }

  _check() {
    if (this.aborted) throw new AbortError();
  }
}

function publicPlayer(p) {
  return { id: p.id, name: p.name, color: p.color, avatar: p.avatar, photo: p.photo || null };
}

module.exports = { GameContext, AbortError, publicPlayer, shuffle };
