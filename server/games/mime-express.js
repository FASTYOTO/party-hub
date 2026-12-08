// ============================================================================
//  MIME EXPRESS
//  À tour de rôle, un joueur choisit un mot parmi trois et le mime en vrai,
//  devant tout le monde. Les autres tapent leurs propositions sur leur
//  téléphone autant de fois qu'ils veulent : le serveur vérifie tout seul
//  (accents, articles et petites fautes de frappe pardonnés). Le mot se
//  dévoile lettre par lettre sur l'écran au fil du temps.
//  Plus on trouve vite, plus on marque. Le mimeur marque pour chaque joueur
//  qui trouve.
// ============================================================================

const TURN = Number(process.env.MIME_DUREE) || 80;   // secondes pour mimer
const CHOOSE = 15;                                    // secondes pour choisir le mot

const WORDS = [
  // Actions
  'se brosser les dents', 'faire du ski', 'jongler', 'faire la vaisselle', 'nager', 'conduire une voiture',
  'prendre une douche', 'faire un selfie', 'pêcher', 'repasser', 'faire du yoga', 'peindre un mur',
  'marcher sur la lune', 'faire du surf', 'grimper', 'éternuer', 'bâiller', 'se maquiller',
  'tondre la pelouse', 'faire des crêpes', 'patiner', 'boxer', 'ramer', 'tricoter',
  // Métiers
  'pompier', 'dentiste', 'chef d\'orchestre', 'serveur', 'magicien', 'coiffeur', 'astronaute',
  'policier', 'photographe', 'chirurgien', 'mime', 'facteur', 'pilote', 'arbitre', 'DJ',
  // Animaux
  'gorille', 'pingouin', 'kangourou', 'serpent', 'poulet', 'éléphant', 'crabe', 'grenouille',
  'chat', 'flamant rose', 'méduse', 'paresseux', 'dauphin', 'araignée', 'escargot',
  // Objets et situations
  'parapluie', 'aspirateur', 'machine à laver', 'ascenseur', 'trampoline', 'téléphone', 'bougie',
  'guitare', 'batterie', 'violon', 'piano', 'montagnes russes', 'feu d\'artifice', 'embouteillage',
  'tempête', 'zombie', 'robot', 'vampire', 'statue', 'fantôme', 'momie', 'super-héros',
  'bonhomme de neige', 'pirate', 'chevalier', 'sumo', 'ninja', 'mariage', 'anniversaire',
];

// ---------- Vérification des réponses ----------

const ARTICLES = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'des', 'du', 'de', 'd', 'se', 's', 'faire', 'un']);

function normalize(text) {
  const words = String(text)
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  while (words.length > 1 && ARTICLES.has(words[0])) words.shift();
  return words.map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)).join(' ');
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/** 'found' | 'close' | 'wrong' */
function check(guess, word) {
  const g = normalize(guess);
  const w = normalize(word);
  if (!g) return 'wrong';
  const d = distance(g, w);
  if (d === 0 || (d === 1 && w.length >= 6)) return 'found';
  if (d <= 2 || (g.length >= 4 && w.includes(g)) || (w.length >= 4 && g.includes(w))) return 'close';
  return 'wrong';
}

/** Mot à trous : lettres cachées sauf celles déjà dévoilées (insécables dans un mot). */
function hintOf(word, revealed) {
  let i = 0;
  return word.split(' ').map((part) => {
    const out = [...part].map((ch) => {
      const idx = i++;
      return /[^\p{L}\p{N}]/u.test(ch) || revealed.has(idx) ? ch.toUpperCase() : '_';
    }).join(' ');
    i++; // l'espace entre les mots
    return out;
  }).join('   ');
}

module.exports = {
  id: 'mime-express',
  name: 'Mime Express',
  icon: 'mask',
  description: 'Mimez un mot en vrai, les autres tapent leurs idées sur leur téléphone. Le plus rapide gagne !',
  minPlayers: 3,
  maxPlayers: 12,
  duration: '15 min',
  color: '#d98a6a',

  async run(ctx) {
    const players = ctx.players;
    const order = ctx.shuffle(players);
    const laps = players.length <= 4 ? 2 : 1;
    const turns = [];
    for (let l = 0; l < laps; l++) turns.push(...order);
    const used = new Set();

    await ctx.wait(9, {
      type: 'title',
      icon: 'mask',
      title: 'Mime Express',
      text: 'Chacun son tour, un joueur mime un mot sans parler. Les autres tapent leurs propositions sur leur téléphone, autant qu\'ils veulent. Plus vous trouvez vite, plus vous marquez !',
    });

    for (let t = 0; t < turns.length; t++) {
      const mimer = ctx.playerById(turns[t].id);
      if (!mimer) continue;
      const guessers = ctx.players.filter((p) => p.id !== mimer.id);
      if (!guessers.length) break;
      const turnTitle = `Tour ${t + 1} / ${turns.length}`;

      // 1) Le mimeur choisit son mot
      const choices = ctx.sample(WORDS.filter((w) => !used.has(w)), 3);
      ctx.everyone((p) => (p.id === mimer.id ? null : { type: 'wait', icon: 'mask', title: `${mimer.name} va mimer`, text: 'Préparez-vous à deviner !' }));
      const pickRes = await ctx.ask({
        players: [mimer],
        time: CHOOSE,
        view: { type: 'choice', title: 'À vous de mimer !', text: 'Choisissez votre mot. Personne d\'autre ne le voit.', options: choices.map((w) => ({ value: w, label: w })) },
        host: { type: 'title', icon: 'mask', title: `Au tour de ${mimer.name}`, text: `${mimer.name} choisit son mot en secret…` },
        doneText: 'Préparez-vous…',
      });
      const word = pickRes[mimer.id] || choices[0];
      used.add(word);

      // 2) Le mime
      const letters = [...word].map((c, i) => (/[\p{L}\p{N}]/u.test(c) ? i : -1)).filter((i) => i >= 0);
      const revealOrder = ctx.shuffle(letters);
      const maxReveal = Math.floor(letters.length * 0.4);
      const revealed = new Set();
      const start = Date.now();
      const deadline = start + TURN * 1000;
      const found = [];        // [{ id, at }]
      const feed = [];
      let over = false;
      let gaveUp = false;

      const isFound = (id) => found.some((f) => f.id === id);
      const showHost = () => {
        if (over) return;
        ctx.host({
          type: 'mime',
          title: turnTitle,
          mimer,
          hint: hintOf(word, revealed),
          text: `${letters.length} lettres · tapez vos idées sur votre téléphone !`,
          feed: feed.slice(-7).reverse(),
          deadline,
          progress: guessers.map((g) => ({ ...g, done: isFound(g.id) })),
        });
      };

      let endTurn;
      const turnEnded = new Promise((resolve) => { endTurn = resolve; });
      const finishTurn = () => {
        if (over) return;
        over = true;
        endTurn();
        ctx._skip(); // ferme les questions encore ouvertes
      };

      const timer = setInterval(() => {
        try {
          const elapsed = (Date.now() - start) / (TURN * 1000);
          const want = Math.min(maxReveal, Math.floor(Math.max(0, elapsed - 0.35) / 0.65 * (maxReveal + 1)));
          if (want > revealed.size) {
            while (revealed.size < want) revealed.add(revealOrder[revealed.size]);
            showHost();
          }
          if (Date.now() >= deadline) finishTurn();
        } catch { /* partie interrompue */ }
      }, 1000);

      const mimerLoop = (async () => {
        const res = await ctx.ask({
          players: [mimer],
          time: TURN,
          view: {
            type: 'choice',
            title: 'Mimez !',
            text: 'Sans parler, sans montrer d\'objet, sans écrire. Le mot se dévoile petit à petit sur l\'écran.',
            note: word, noteTitle: 'Votre mot', noteIcon: 'lock', noteTone: 'secret',
            options: [{ value: 'pass', label: 'Personne ne trouve : on passe' }],
          },
          doneText: 'Mot abandonné.',
        });
        if (!over && res[mimer.id] === 'pass') { gaveUp = true; finishTurn(); }
      })();

      const guesserLoop = async (g) => {
        let feedback = '';
        while (!over) {
          const res = await ctx.ask({
            players: [g],
            time: Math.max(1, Math.ceil((deadline - Date.now()) / 1000)),
            view: {
              type: 'text',
              title: `Que mime ${mimer.name} ?`,
              text: hintOf(word, revealed),
              placeholder: 'Votre proposition',
              maxLength: 40,
              remember: false,
              hint: feedback || 'Tapez autant de propositions que vous voulez.',
            },
            doneText: 'Vérification…',
          });
          if (over) return;
          if (!(g.id in res)) {
            const live = ctx.room.players.get(g.id);
            if (!live || !live.connected) return; // joueur parti
            finishTurn();                          // l'écran principal a passé l'étape
            return;
          }
          const guess = res[g.id];
          const verdict = check(guess, word);
          if (verdict === 'found') {
            found.push({ id: g.id, at: Date.now() });
            feed.push({ author: g, kind: 'found' });
            ctx.player(g.id, { type: 'wait', icon: 'checkCircle', title: 'Bien joué !', text: `C'était bien « ${word} ». Regardez les autres chercher…` });
            if (guessers.every((x) => isFound(x.id) || !ctx.playerById(x.id))) finishTurn();
            else showHost();
            return;
          }
          if (verdict === 'close') {
            feed.push({ author: g, kind: 'close' });
            feedback = `Presque ! « ${guess} » est tout proche.`;
          } else {
            feed.push({ author: g, text: guess });
            feedback = `Non, ce n'est pas « ${guess} ».`;
          }
          showHost();
        }
      };

      showHost();
      try {
        const loops = Promise.all([mimerLoop, ...guessers.map(guesserLoop)]);
        await Promise.race([turnEnded, loops]); // loops échoue si la partie est interrompue
        await loops;
      } finally {
        clearInterval(timer);
        over = true;
      }

      // 3) Points et révélation
      found.sort((a, b) => a.at - b.at);
      found.forEach((f, i) => {
        const left = Math.max(0, (deadline - f.at) / (TURN * 1000));
        ctx.addPoints(f.id, 100 + Math.round(400 * left) + (i === 0 ? 100 : 0));
      });
      if (found.length) ctx.addPoints(mimer.id, 120 * found.length);

      const finders = found.map((f) => ctx.playerById(f.id)).filter(Boolean);
      ctx.everyone({ type: 'wait', icon: 'mask', title: `C'était « ${word} »`, text: 'Regardez l\'écran.' });
      await ctx.wait(7, {
        type: 'title',
        icon: finders.length ? 'checkCircle' : 'ghost',
        title: `C'était « ${word} »`,
        text: finders.length
          ? `Trouvé par ${finders.map((p) => p.name).join(', ')}. ${mimer.name} marque ${120 * finders.length} points.`
          : (gaveUp ? `${mimer.name} a abandonné. Personne ne marque.` : 'Personne n\'a trouvé… Personne ne marque.'),
      });

      if ((t + 1) % players.length === 0 && t + 1 < turns.length) await ctx.showScores({ title: 'Classement provisoire' });
    }
  },

  // Exporté pour les tests.
  _check: check,
  _hint: hintOf,
};
