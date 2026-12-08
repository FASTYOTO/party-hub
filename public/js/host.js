// Écran principal (TV / PC) : salle d'attente, choix du jeu, affichage des parties.
const socket = io();
const main = document.getElementById('main');
const actions = document.getElementById('actions');
const accountSlot = document.getElementById('account');

let state = null;
let screenKey = null; // ce qui est actuellement affiché, pour ne redessiner que si nécessaire
let lastGameId = null;

socket.on('connect', () => {
  socket.emit('host:create', { resume: sessionStorage.getItem('hostCode') }, (res) => {
    if (res?.ok) sessionStorage.setItem('hostCode', res.code);
  });
});
socket.on('disconnect', () => toast('Connexion perdue… reconnexion en cours', 4000));
socket.on('host:state', (s) => {
  state = s;
  if (s.game) lastGameId = s.game.id;
  render();
});

// Empêche l'écran de se mettre en veille pendant la soirée.
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* pas grave */ }
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && keepAwake());
keepAwake();

// ---------------------------------------------------------------- Compte Google
function renderAccount(user) {
  if (!window.PartyAuth) return setChildren(accountSlot);
  if (!user) {
    return setChildren(accountSlot,
      h('button', { class: 'btn small btn-google', onclick: () => PartyAuth.signIn().catch((e) => toast(e.message, 5000)) },
        googleLogo(), h('span', null, 'Se connecter')));
  }
  setChildren(accountSlot,
    h('span', { class: 'host-account', title: user.name },
      avatarEl({ photo: user.photo, avatar: 'user', color: 'var(--accent)' }),
      h('span', null, user.name.split(' ')[0]),
      h('button', { class: 'link-btn', title: 'Se déconnecter', onclick: () => PartyAuth.signOut() }, icon('logout'))));
}
if (window.PartyAuth) PartyAuth.onChange(renderAccount);
else window.addEventListener('partyauth-ready', () => PartyAuth.onChange(renderAccount), { once: true });

// ======================================================================
function render() {
  if (!state) return;
  if (state.phase === 'lobby') renderLobby();
  else if (state.phase === 'playing') renderPlaying();
  else renderResults();
}

function setActions(...els) {
  setChildren(actions, ...els);
}

// ---------------------------------------------------------------- Lobby
function renderLobby() {
  const url = state.joinUrls[0] || location.origin;
  const key = `lobby|${state.code}|${url}`;
  if (screenKey !== key) {
    screenKey = key;
    const qr = h('div', { class: 'qr', id: 'qr' });
    setChildren(main,
      h('div', { class: 'lobby' },
        h('section', { class: 'panel join-card' },
          h('div', { class: 'muted' }, 'Sur votre téléphone, allez sur'),
          h('div', { class: 'url' }, url.replace(/^https?:\/\//, '')),
          qr,
          h('div', { class: 'muted' }, 'puis entrez le code'),
          h('div', { class: 'code' }, state.code),
          h('div', { class: 'players-strip', id: 'players' }),
          h('div', { class: 'muted', id: 'player-hint' }),
        ),
        h('section', { class: 'games-area' },
          h('h2', null, 'Choisissez un jeu'),
          h('div', { class: 'games-grid', id: 'games' }),
        ),
      ),
    );
    if (window.QRCode) new QRCode(qr, { text: `${url}/?code=${state.code}`, width: 180, height: 180, correctLevel: QRCode.CorrectLevel.M });
    else qr.remove();
  }
  setActions(h('span', { class: 'room-chip' }, `Salle ${state.code}`));

  const connected = state.players.filter((p) => p.connected).length;
  document.getElementById('players').replaceChildren(
    ...state.players.map((p) =>
      playerChip(p, {
        class: p.connected ? '' : 'off',
        title: 'Cliquer pour retirer ce joueur',
        after: p.vip ? h('span', { class: 'crown', title: 'VIP' }, icon('crown')) : null,
        onclick: () => confirm(`Retirer ${p.name} de la salle ?`) && socket.emit('host:kick', { playerId: p.id }),
      })),
  );
  document.getElementById('player-hint').textContent = state.players.length
    ? `${connected} joueur${connected > 1 ? 's' : ''} · ${state.maxPlayers} max · le VIP (couronne) peut aussi lancer un jeu depuis son téléphone`
    : 'En attente des joueurs…';

  document.getElementById('games').replaceChildren(
    ...state.games.map((g) => {
      const tooFew = connected < g.minPlayers;
      const tooMany = connected > g.maxPlayers;
      return h('button', {
        class: 'game-card',
        style: { '--c': g.color },
        disabled: tooFew || tooMany,
        title: tooFew ? `Il faut au moins ${g.minPlayers} joueurs` : tooMany ? `${g.maxPlayers} joueurs maximum` : `Lancer ${g.name}`,
        onclick: () => startGame(g.id),
      },
      // Miniature 16:9 avec badge de durée, puis titre et infos en dessous.
      h('div', { class: 'thumb' },
        icon(g.icon),
        g.duration && h('span', { class: 'duration' }, g.duration)),
      h('div', { class: 'card-body' },
        h('span', { class: 'gicon' }, icon(g.icon)),
        h('div', null,
          h('h3', null, g.name),
          h('p', null, g.description),
          h('div', { class: 'meta' },
            h('span', null, icon('users'), `${g.minPlayers} à ${g.maxPlayers} joueurs`)))));
    }),
    h('div', { class: 'game-card soon' },
      h('div', { class: 'thumb' }, icon('sparkles')),
      h('div', { class: 'card-body' },
        h('span', { class: 'gicon' }, icon('sparkles')),
        h('div', null,
          h('h3', null, 'Bientôt…'),
          h('p', null, 'Les prochains jeux apparaîtront ici automatiquement.')))),
  );
}

function startGame(gameId) {
  socket.emit('host:start', { gameId }, (res) => {
    if (!res?.ok) toast(res?.error || 'Impossible de lancer le jeu');
  });
}

// ---------------------------------------------------------------- Partie
// Joueurs arrivés en cours de partie : ils regardent et joueront à la suivante.
function spectatorChip() {
  const list = state.players.filter((p) => p.spectator && p.connected);
  if (!list.length) return null;
  return h('span', { class: 'room-chip spectators', title: list.map((p) => p.name).join(', ') },
    icon('eye'), ` ${list.length} spectateur${list.length > 1 ? 's' : ''}`);
}

function renderPlaying() {
  setActions(
    h('span', { class: 'room-chip' }, `${state.game?.name || ''} · ${state.code}`),
    spectatorChip(),
    iconBtn('next', 'Suivant', { class: 'btn small secondary', onclick: () => socket.emit('host:skip'), title: 'Passer à l\'étape suivante' }),
    iconBtn('home', 'Quitter', { class: 'btn small secondary', onclick: () => confirm('Arrêter la partie et revenir au hub ?') && socket.emit('host:lobby') }),
  );

  const view = state.view || { type: 'title', title: 'Chargement…' };
  const key = 'play|' + viewKey(view, ['progress']);
  if (screenKey === key) {
    // Même écran : on met juste à jour la liste des joueurs qui ont répondu.
    const prog = document.getElementById('progress');
    if (prog && view.progress) prog.replaceChildren(...progressChips(view.progress));
    return;
  }
  screenKey = key;
  setChildren(main, h('div', { class: 'stage' }, ...renderHostView(view)));
}

function progressChips(progress) {
  return progress.map((p) => playerChip(p, {
    class: p.done ? 'done' : '',
    after: h('span', { class: 'state' }, icon(p.done ? 'check' : 'dots')),
  }));
}

function heading(v, timer) {
  return h('div', { style: { display: 'flex', gap: '14px', alignItems: 'center' } }, h('h2', { class: 's-title' }, v.title), timer);
}

function renderHostView(v) {
  const timer = timerEl(v.timeLeft);
  const progress = v.progress ? h('div', { class: 'progress', id: 'progress' }, progressChips(v.progress)) : null;

  switch (v.type) {
    case 'title':
      return [
        v.icon && icon(v.icon, 'icon-hero'),
        h('h1', { class: 's-big' }, v.title),
        v.text && h('p', { class: 's-text' }, v.text),
        timer, progress,
      ];

    case 'question':
      return [
        heading(v, timer),
        h('div', { class: 's-big' }, v.text),
        h('p', { class: 's-cta' }, icon('pencil'), 'Répondez sur votre téléphone !'),
        progress,
      ];

    case 'cards':
      return [
        heading(v, timer),
        v.text && h('div', { class: 's-text' }, v.text),
        h('div', { class: 'cards' },
          (v.items || []).map((it, i) =>
            h('div', { class: `card ${it.highlight ? 'highlight' : ''}`, style: { animationDelay: `${i * 0.08}s` } },
              it.badge && h('span', { class: 'badge' }, it.badge),
              it.meme ? memeEl(it.meme) : it.image && h('img', { src: it.image, alt: '' }),
              it.text && h('div', { class: `ctext ${it.small || it.text.length > 50 ? 'small' : ''}` }, it.text),
              it.caption && h('div', { class: 'ccaption' }, it.caption),
              it.author && h('div', { class: 'cauthor' }, avatarEl(it.author), it.author.name)))),
        progress,
      ];

    // Prompteur de journal télévisé : lignes déjà lues en retrait, ligne en cours en grand.
    case 'prompter': {
      const lines = v.lines || [];
      const current = v.current ?? 0;
      const lineEl = (segments) => segments.map((s) => (typeof s === 'string'
        ? s
        : h('span', { class: 'fill', style: { color: s.author?.color }, title: s.author ? `Écrit par ${s.author.name}` : '' }, s.fill)));
      return [
        h('div', { class: 'live-head' },
          h('span', { class: 'live-badge' }, h('span', { class: 'live-dot' }), 'En direct'),
          h('h2', { class: 's-title' }, v.title), timer),
        v.presenter && h('div', { class: 'cauthor speaker' }, icon('mic'), avatarEl(v.presenter), v.presenter.name),
        h('div', { class: 'prompter' },
          lines.slice(Math.max(0, current - 2), current).map((l) => h('p', { class: 'line past' }, lineEl(l))),
          lines[current] && h('p', { class: 'line now' }, lineEl(lines[current]))),
        h('div', { class: 's-count' }, `${Math.min(current + 1, lines.length)} / ${lines.length}`),
        progress,
      ];
    }

    // Dessin commun trait par trait : toile, joueur en cours, ordre de passage.
    case 'canvas': {
      const size = 900;
      const canvas = h('canvas', { class: 'shared-canvas', width: size, height: size });
      paintStrokes(canvas.getContext('2d'), size, v.strokes || []);
      return [
        heading(v, timer),
        v.text && h('div', { class: 's-text' }, v.text),
        canvas,
        v.order && h('div', { class: 'progress turn-order' }, v.order.map((p) =>
          playerChip(p, { class: p.id === v.current ? 'current' : '' }))),
      ];
    }

    // Mime : qui mime, mot à trous qui se dévoile, propositions en direct.
    case 'mime':
      return [
        h('div', { class: 'live-head' },
          h('span', { class: 'live-badge' }, h('span', { class: 'live-dot' }), 'Mime'),
          h('h2', { class: 's-title' }, v.title), timer),
        v.mimer && h('div', { class: 'cauthor speaker' }, icon('mask'), avatarEl(v.mimer), `${v.mimer.name} mime`),
        h('div', { class: 's-big hint' }, v.hint),
        v.text && h('p', { class: 's-text' }, v.text),
        h('div', { class: 'mime-feed' }, (v.feed || []).map((f) =>
          h('div', { class: `mime-guess ${f.kind || ''}` },
            avatarEl(f.author),
            h('span', { class: 'who' }, f.author.name),
            h('span', { class: 'what' }, f.kind === 'found' ? 'a trouvé !' : f.kind === 'close' ? 'est tout proche…' : f.text)))),
        progress,
      ];

    // Prise de parole : rôle, citation en grand, orateur.
    case 'speech':
      return [
        v.icon && icon(v.icon, 'icon-hero'),
        heading(v, timer),
        h('blockquote', { class: 'speech' }, `« ${v.text} »`),
        v.speaker && h('div', { class: 'cauthor speaker' }, avatarEl(v.speaker), v.speaker.name),
        progress,
      ];

    case 'bars': {
      const max = Math.max(1, ...(v.items || []).map((i) => i.value || 0));
      return [
        heading(v, timer),
        v.text && h('div', { class: 's-text' }, v.text),
        h('div', { class: 'bars' },
          (v.items || []).map((it) => {
            const fill = h('div', { class: 'bar-fill', style: { width: '0%' } });
            requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${((it.value || 0) / max) * 100}%`; }));
            return h('div', { class: `bar-row ${it.highlight ? 'highlight' : ''}` },
              h('div', null, it.author ? [avatarEl(it.author), ' '] : null, it.label),
              h('div', { class: 'bar-track' }, fill),
              h('div', null, it.value));
          })),
        progress,
      ];
    }

    case 'scores':
      return [heading(v, timer), scoreList(v.scores || [])];

    default:
      return [h('h2', null, v.title || ''), h('p', { class: 'muted' }, `Vue inconnue : ${v.type}`)];
  }
}

function scoreList(scores) {
  return h('div', { class: 'scores' },
    scores.map((s, i) =>
      h('div', { class: `score-row ${s.rank === 1 ? 'first' : ''}`, style: { animationDelay: `${i * 0.07}s` } },
        h('span', { class: 'rank' }, s.rank === 1 ? icon('trophy') : `#${s.rank}`),
        avatarEl(s),
        h('span', { class: 'name' }, s.name),
        s.delta ? h('span', { class: 'delta' }, `+${s.delta}`) : null,
        h('span', null, s.score))));
}

// ---------------------------------------------------------------- Résultats
function renderResults() {
  const key = `results|${JSON.stringify(state.results)}`;
  setActions(h('span', { class: 'room-chip' }, `Salle ${state.code}`));
  if (screenKey === key) return;
  screenKey = key;
  const ranking = (state.results?.ranking || []).map((r) => ({ ...r, delta: 0 }));
  const winner = ranking[0];
  setChildren(main,
    h('div', { class: 'stage' },
      icon('trophy', 'icon-hero'),
      h('h1', { class: 's-big' }, winner ? `${winner.name} remporte la partie !` : 'Partie terminée'),
      scoreList(ranking),
      h('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' } },
        iconBtn('replay', 'Rejouer', { class: 'btn', onclick: () => startGame(state.results.gameId || lastGameId) }),
        iconBtn('home', 'Choisir un autre jeu', { class: 'btn secondary', onclick: () => socket.emit('host:lobby') }))),
  );
}
