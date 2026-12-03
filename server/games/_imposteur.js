// ============================================================================
//  Logique commune aux deux jeux de l'imposteur (fichier ignoré par le
//  chargeur car il commence par "_").
//
//  Chaque manche : tout le monde reçoit le même mot secret, sauf l'imposteur
//  (deux à partir de 5 joueurs) qui ne connaît que la catégorie. Chacun à son
//  tour ajoute un indice (un trait de dessin, ou un mot), deux tours de table,
//  puis on vote. Un imposteur démasqué peut encore gagner en devinant le mot.
// ============================================================================

// Mots faciles à dessiner comme à évoquer, regroupés par catégorie (les autres
// mots de la catégorie servent de leurres quand un imposteur doit deviner).
const CATEGORIES = {
  'Animaux': ['Girafe', 'Escargot', 'Pieuvre', 'Éléphant', 'Hibou', 'Serpent', 'Papillon', 'Requin', 'Kangourou', 'Tortue'],
  'Cuisine': ['Pizza', 'Banane', 'Gâteau d\'anniversaire', 'Croissant', 'Hamburger', 'Glace', 'Spaghettis', 'Œuf au plat', 'Fromage', 'Carotte'],
  'Maison': ['Parapluie', 'Lampe', 'Brosse à dents', 'Canapé', 'Horloge', 'Ciseaux', 'Clé', 'Baignoire', 'Ampoule', 'Fourchette'],
  'Lieux': ['Plage', 'Château', 'Volcan', 'Phare', 'Igloo', 'Pyramide', 'Fête foraine', 'Île déserte', 'Montagne', 'Cirque'],
  'Transports': ['Fusée', 'Vélo', 'Hélicoptère', 'Sous-marin', 'Montgolfière', 'Train', 'Bateau pirate', 'Trottinette', 'Avion', 'Tracteur'],
  'Métiers': ['Pompier', 'Astronaute', 'Cuisinier', 'Pirate', 'Magicien', 'Chirurgien', 'Clown', 'Jardinier', 'Policier', 'Peintre'],
  'Sports': ['Tennis', 'Ski', 'Bowling', 'Surf', 'Boxe', 'Golf', 'Basket', 'Plongée', 'Escalade', 'Football'],
  'Nature': ['Arc-en-ciel', 'Cactus', 'Champignon', 'Tornade', 'Lune', 'Cascade', 'Sapin', 'Éclair', 'Fleur', 'Soleil'],
  'Objets du quotidien': ['Lunettes', 'Téléphone', 'Guitare', 'Appareil photo', 'Ballon', 'Valise', 'Bougie', 'Marteau', 'Couronne', 'Échelle'],
  'Fêtes et fantastique': ['Dragon', 'Fantôme', 'Sapin de Noël', 'Citrouille', 'Licorne', 'Sorcière', 'Robot', 'Feu d\'artifice', 'Bonhomme de neige', 'Sirène'],
};

const POINTS = {
  goodVote: 200,      // voter pour un imposteur
  undetected: 500,    // imposteur non démasqué
  guessed: 300,       // imposteur démasqué qui devine le mot
  allCaught: 100,     // bonus de chaque joueur honnête si tous les imposteurs tombent
};

const ROUNDS = 3;     // manches par partie
const TABLE_TURNS = 2; // tours de table par manche

const normalize = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/**
 * @param {object} ctx  boîte à outils du moteur
 * @param {object} mode { name, icon, rules, turnTime, isDrawing }
 */
async function runImposteur(ctx, mode) {
  const categoryNames = ctx.sample(Object.keys(CATEGORIES), ROUNDS);

  ctx.everyone({ type: 'wait', title: mode.name, text: 'Lisez les règles sur l\'écran principal.', icon: mode.icon });
  await ctx.wait(12, { type: 'title', icon: mode.icon, title: mode.name, text: mode.rules });

  for (let r = 0; r < ROUNDS; r++) {
    const players = ctx.players;
    if (players.length < 3) break;
    const category = categoryNames[r];
    const word = ctx.pick(CATEGORIES[category]);
    const impCount = players.length >= 5 ? 2 : 1;
    const imposters = ctx.sample(players, impCount);
    const isImp = (p) => imposters.some((i) => i.id === p.id);
    const roundTitle = `Manche ${r + 1} / ${ROUNDS}`;

    // Ordre de passage : jamais un imposteur en premier (il n'aurait aucun indice).
    let order = ctx.shuffle(players);
    const firstHonest = order.findIndex((p) => !isImp(p));
    order = [order[firstHonest], ...order.filter((_, i) => i !== firstHonest)];

    const impText = impCount > 1
      ? `Vous êtes un imposteur ! Vous ne connaissez pas le mot, seulement la catégorie : ${category}. Un autre imposteur se cache aussi parmi vous.`
      : `Vous êtes l'imposteur ! Vous ne connaissez pas le mot, seulement la catégorie : ${category}.`;
    const secretNote = (p) => (isImp(p)
      ? { note: impText, noteTitle: 'Votre rôle', noteIcon: 'mask', noteTone: 'danger' }
      : { note: `${word}  (catégorie : ${category})`, noteTitle: 'Le mot secret', noteIcon: 'lock' });

    // 1) Chacun découvre son mot (en cachant bien son téléphone)
    await ctx.ask({
      time: 25,
      view: (p) => ({
        type: 'choice',
        title: roundTitle,
        text: 'Cachez votre écran !',
        ...secretNote(p),
        hint: isImp(p) ? 'Observez les indices des autres et fondez-vous dans la masse.' : 'Donnez des indices assez clairs pour vos alliés, mais pas trop pour l\'imposteur.',
        options: [{ value: 'ok', label: 'C\'est noté' }],
      }),
      host: {
        type: 'title',
        icon: 'eye',
        title: `${roundTitle} · ${category}`,
        text: impCount > 1
          ? 'Chacun découvre le mot secret… sauf deux imposteurs.'
          : 'Chacun découvre le mot secret… sauf l\'imposteur.',
      },
      doneText: 'Gardez bien le secret !',
    });

    // 2) Tours de table : un indice chacun, deux fois
    const strokes = [];
    const clues = Object.fromEntries(players.map((p) => [p.id, []]));
    const publicOrder = order.map((p) => ctx.playerById(p.id)).filter(Boolean);

    const cluesView = (current) => ({
      type: 'cards',
      title: `${roundTitle} · ${category}`,
      text: current ? `Au tour de ${current.name}` : 'Tous les indices',
      items: publicOrder.map((p) => ({
        text: clues[p.id].length ? clues[p.id].join('  ·  ') : '…',
        author: p,
        highlight: current?.id === p.id,
      })),
    });
    const canvasView = (current) => ({
      type: 'canvas',
      title: `${roundTitle} · ${category}`,
      text: current ? `Au tour de ${current.name} : un seul trait !` : 'Le chef-d\'œuvre collectif',
      strokes,
      order: publicOrder,
      current: current?.id,
    });
    const boardView = (current) => (mode.isDrawing ? canvasView(current) : cluesView(current));

    for (let t = 0; t < TABLE_TURNS; t++) {
      for (const turnPlayer of order) {
        const p = ctx.playerById(turnPlayer.id);
        if (!p) continue;
        const turnLabel = `Tour ${t + 1} / ${TABLE_TURNS}`;
        ctx.everyone((o) => (o.id === p.id ? null : {
          type: 'wait',
          icon: mode.icon,
          title: `Au tour de ${p.name}`,
          text: 'Regardez l\'écran principal.',
          ...secretNote(o),
        }));
        const view = mode.isDrawing
          ? {
            type: 'stroke',
            title: `${turnLabel} · À vous !`,
            text: 'Ajoutez UN seul trait au dessin.',
            ...secretNote(p),
            strokes: [...strokes],
            color: p.color,
          }
          : {
            type: 'text',
            title: `${turnLabel} · À vous !`,
            text: 'Donnez UN mot en rapport avec le mot secret.',
            ...secretNote(p),
            placeholder: 'Un mot…',
            maxLength: 24,
            remember: false,
            hint: clues[p.id].length ? `Vos indices : ${clues[p.id].join(', ')}` : null,
          };
        const res = await ctx.ask({ time: mode.turnTime, players: [p], view, host: boardView(p), doneText: 'Bien joué ! Regardez l\'écran.' });
        const value = res[p.id];
        if (mode.isDrawing) {
          if (value) strokes.push({ points: value.points, color: p.color });
        } else {
          let clue = value ? value.split(' ').slice(0, 3).join(' ') : '(rien)';
          // Donner le mot secret lui-même est interdit.
          if (!isImp(p) && normalize(clue) && normalize(clue) === normalize(word)) clue = '[censuré]';
          clues[p.id].push(clue);
        }
      }
    }

    // 3) Le vote
    const votes = await ctx.ask({
      time: 45,
      view: (p) => ({
        type: 'choice',
        title: impCount > 1 ? 'Qui sont les imposteurs ?' : 'Qui est l\'imposteur ?',
        text: impCount > 1 ? 'Votez pour l\'un des deux imposteurs.' : 'Votez pour le joueur qui ne connaissait pas le mot.',
        ...secretNote(p),
        options: publicOrder.filter((o) => o.id !== p.id).map((o) => ({ value: o.id, label: o.name })),
      }),
      host: { ...boardView(null), title: impCount > 1 ? 'Qui sont les imposteurs ?' : 'Qui est l\'imposteur ?', text: 'Votez sur votre téléphone !' },
      doneText: 'Vote enregistré.',
    });

    ctx.everyone({ type: 'wait', title: 'Les votes sont clos', text: 'Regardez l\'écran !', icon: 'ballot' });
    const count = {};
    for (const target of Object.values(votes)) count[target] = (count[target] || 0) + 1;
    // Démasqué : un imposteur qui a reçu des votes et fait partie des plus votés.
    const sorted = Object.values(count).sort((a, b) => b - a);
    const threshold = sorted[impCount - 1] ?? sorted[sorted.length - 1] ?? Infinity;
    const caught = imposters.filter((i) => (count[i.id] || 0) > 0 && (count[i.id] || 0) >= threshold);

    for (const [voter, target] of Object.entries(votes)) {
      const v = ctx.playerById(voter);
      if (v && !isImp(v) && imposters.some((i) => i.id === target)) ctx.addPoints(voter, POINTS.goodVote);
    }
    for (const i of imposters) if (!caught.includes(i)) ctx.addPoints(i.id, POINTS.undetected);
    if (caught.length === imposters.length) for (const p of players) if (!isImp(p)) ctx.addPoints(p.id, POINTS.allCaught);

    await ctx.wait(8, {
      type: 'bars',
      title: 'Les votes',
      text: `Catégorie : ${category}`,
      items: publicOrder.map((p) => ({ label: p.name, value: count[p.id] || 0, author: p })).sort((a, b) => b.value - a.value),
    });

    // 4) La révélation
    const names = imposters.map((i) => i.name).join(' et ');
    const plural = impCount > 1;
    let revealTitle;
    if (caught.length === imposters.length) revealTitle = plural ? `Démasqués ! ${names} étaient les imposteurs` : `Démasqué ! ${names} était l'imposteur`;
    else if (caught.length === 0) revealTitle = plural ? `Raté ! Les imposteurs étaient ${names}` : `Raté ! L'imposteur était ${names}`;
    else revealTitle = `${caught[0].name} est démasqué, mais ${imposters.find((i) => !caught.includes(i)).name} s'en sort !`;
    await ctx.wait(7, {
      type: 'title',
      icon: caught.length ? 'lock' : 'mask',
      title: revealTitle,
      text: caught.length ? 'Dernière chance pour eux : deviner le mot secret !' : `Le mot secret était : ${word}`,
    });

    // 5) Dernière chance : les imposteurs démasqués devinent le mot
    if (caught.length) {
      const options = ctx.shuffle([word, ...ctx.sample(CATEGORIES[category].filter((w) => w !== word), 5)]);
      ctx.everyone((p) => (caught.some((c) => c.id === p.id) ? null : { type: 'wait', icon: 'door', title: 'Dernière chance…', text: `${caught.map((c) => c.name).join(' et ')} tente${caught.length > 1 ? 'nt' : ''} de deviner le mot.` }));
      const guesses = await ctx.ask({
        time: 30,
        players: caught,
        view: {
          type: 'choice',
          title: 'Dernière chance',
          text: 'Quel était le mot secret ?',
          note: 'Devinez le mot grâce aux indices des autres pour marquer quand même des points.',
          noteTitle: 'Évasion', noteIcon: 'door', noteTone: 'danger',
          options: options.map((o) => ({ value: o, label: o })),
        },
        host: { type: 'cards', title: 'Dernière chance', text: 'Les imposteurs démasqués doivent deviner le mot secret', items: options.map((o) => ({ text: o })) },
      });
      const winners = caught.filter((c) => guesses[c.id] === word);
      for (const w of winners) ctx.addPoints(w.id, POINTS.guessed);
      await ctx.wait(7, {
        type: 'title',
        icon: winners.length ? 'door' : 'lock',
        title: winners.length ? `${winners.map((w) => w.name).join(' et ')} devine${winners.length > 1 ? 'nt' : ''} le mot !` : 'Personne n\'a trouvé le mot !',
        text: `Le mot secret était : ${word}`,
      });
    }

    // 6) Récapitulatif : le dessin ou les indices, avec les imposteurs signalés
    ctx.everyone({ type: 'wait', icon: mode.icon, title: `Le mot était : ${word}`, text: 'Regardez l\'écran !' });
    if (mode.isDrawing) {
      await ctx.wait(8, { ...canvasView(null), title: `Le mot était : ${word}`, text: `Imposteur${plural ? 's' : ''} : ${names}` });
    } else {
      await ctx.wait(9, {
        ...cluesView(null),
        title: `Le mot était : ${word}`,
        items: publicOrder.map((p) => ({
          text: clues[p.id].join('  ·  ') || '…',
          author: p,
          badge: isImp(p) ? 'Imposteur' : null,
          highlight: isImp(p),
        })),
      });
    }

    if (r < ROUNDS - 1) await ctx.showScores({ title: 'Scores' });
  }
}

module.exports = { runImposteur, CATEGORIES };
