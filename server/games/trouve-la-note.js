// ============================================================================
//  TROUVE LA NOTE
//  Une note de 1 à 10 est tirée au hasard. Tout le monde la connaît, sauf deux
//  chercheurs. Les chercheurs lancent des activités depuis leur téléphone :
//  question sur un thème (« Cite un animal : 1 = minuscule, 10 = gigantesque »),
//  dessin, défi, interrogatoire… Les autres répondent en se calant sur la note.
//  Chaque chercheur donne sa note quand il veut : le plus proche gagne.
// ============================================================================
const { runEnquete, pickKnower, pickOption, liveScene, drawingScene } = require('./_enquete');

// Questions « sur une échelle » : la réponse doit correspondre à la note.
const SCALES = {
  'Animaux': [['Cite un animal', 'minuscule', 'gigantesque'], ['Cite un animal', 'inoffensif', 'terrifiant'], ['Cite un animal', 'moche', 'magnifique']],
  'Cuisine': [['Cite un plat', 'immangeable', 'délicieux'], ['Cite un aliment', 'très sain', 'très gras'], ['Cite une boisson', 'imbuvable', 'divine']],
  'Cinéma et séries': [['Cite un film', 'navet', 'chef-d\'œuvre'], ['Cite un personnage', 'méchant', 'gentil'], ['Cite une série', 'ennuyeuse', 'addictive']],
  'Voyages': [['Cite une destination', 'cauchemar', 'paradis'], ['Cite un pays', 'glacial', 'brûlant'], ['Cite un moyen de transport', 'lent', 'ultra rapide']],
  'Quotidien': [['Cite une situation', 'horrible', 'géniale'], ['Cite un objet', 'inutile', 'indispensable'], ['Cite une tâche ménagère', 'agréable', 'insupportable']],
  'Métiers': [['Cite un métier', 'ennuyeux', 'passionnant'], ['Cite un métier', 'tranquille', 'dangereux'], ['Cite un métier', 'mal payé', 'très bien payé']],
  'Célébrités': [['Cite une célébrité', 'inconnue', 'superstar mondiale'], ['Cite une célébrité', 'agaçante', 'adorable']],
  'Sport': [['Cite un sport', 'reposant', 'épuisant'], ['Cite un sport', 'sans risque', 'extrême']],
};

const DRAWINGS = [
  ['une météo', 'tempête', 'grand soleil'], ['un visage', 'effondré', 'aux anges'], ['une maison', 'taudis', 'château'],
  ['un repas', 'raté', 'festin'], ['une voiture', 'épave', 'bolide'], ['un anniversaire', 'catastrophe', 'fête de rêve'],
];

const CHALLENGES = [
  ['Applaudissez', 'du bout des doigts', 'standing ovation'], ['Poussez un cri de joie', 'timide', 'hurlement'],
  ['Faites une grimace', 'légère', 'extrême'], ['Dansez', 'presque immobile', 'complètement déchaîné'],
  ['Riez', 'petit sourire', 'fou rire'], ['Chantez « Joyeux anniversaire »', 'sans aucune envie', 'comme une star'],
];

const POINTS = { exact: 800, offByOne: 300, offByTwo: 100, timeBonusMax: 300, helpers: 150 };
const DURATION = Number(process.env.ENQUETE_DUREE) || 300;

const scaleText = (low, high) => `1 = ${low}, 10 = ${high}`;

module.exports = {
  id: 'trouve-la-note',
  name: 'Trouve la Note',
  icon: 'medal',
  description: 'Une note secrète de 1 à 10. Deux chercheurs la devinent grâce à vos réponses calées sur la note : questions, dessins, défis.',
  minPlayers: 3,
  maxPlayers: 10,
  duration: '15 min',
  color: '#e0b25f',

  run(ctx) {
    return runEnquete(ctx, {
      name: 'Trouve la Note',
      icon: 'medal',
      rounds: 3,
      rules: 'Une note de 1 à 10 est tirée au hasard. Tout le monde la connaît, sauf deux chercheurs. '
        + 'Les chercheurs lancent des questions, des dessins ou des défis : vous répondez à voix haute en vous calant sur la note. '
        + 'Chaque chercheur donne sa note quand il veut : plus il est proche, plus il gagne !',
      seekerBrief: 'Lancez des activités et observez les réponses : elles sont calées sur la note secrète. Donnez votre note quand vous êtes sûr de vous.',
      knowerHint: 'Répondez toujours en fonction de la note : 1 = le pire, 10 = le meilleur.',
      seekerCount: () => 2,

      newSecret: (c) => ({ note: 1 + Math.floor(Math.random() * 10) }),
      knowerNote: (secret) => ({ note: `${secret.note} / 10`, noteTitle: 'La note secrète', noteIcon: 'lock' }),
      activeSeekers: (game) => game.seekers.filter((s) => !(s.id in (game.state.guesses || {})) && game.ctx.playerById(s.id)),
      status: (game) => {
        const done = Object.keys(game.state.guesses || {}).length;
        return `${done} / ${game.seekers.length} note${done > 1 ? 's' : ''} donnée${done > 1 ? 's' : ''} · ${Math.ceil(game.secondsLeft() / 60)} min`;
      },
      isOver: (game) => Object.keys(game.state.guesses || {}).length >= game.seekers.length,

      activities: {
        question: {
          label: 'Poser une question sur un thème',
          async run(c, game, seeker) {
            const theme = await pickOption(c, game, seeker, 'Question', 'Choisissez un thème', Object.keys(SCALES));
            const target = await pickKnower(c, game, seeker, 'Question');
            const [q, low, high] = c.pick(SCALES[theme]);
            game.log.push(`Question à ${target.name}`);
            await liveScene(c, game, seeker, {
              host: { type: 'title', icon: 'mic', title: `${q} (${scaleText(low, high)})`, text: `${target.name}, réponds à voix haute selon la note !` },
              knowerView: (p) => (p.id === target.id
                ? { type: 'wait', icon: 'mic', title: 'À vous de répondre', text: `${q} : ${scaleText(low, high)}`, note: `${game.secret.note} / 10`, noteTitle: 'Répondez pour cette note', noteIcon: 'lock' }
                : null),
            });
          },
        },
        dessin: {
          label: 'Faire dessiner un joueur',
          async run(c, game, seeker) {
            const drawer = await pickKnower(c, game, seeker, 'Dessin');
            const [what, low, high] = c.pick(DRAWINGS);
            await drawingScene(c, game, seeker, {
              drawer,
              prompt: `Dessinez ${what} qui vaut ${game.secret.note}/10 (${scaleText(low, high)})`,
              publicPrompt: `${what[0].toUpperCase()}${what.slice(1)} noté(e) ?/10 (${scaleText(low, high)})`,
              extraNote: { note: `${game.secret.note} / 10`, noteTitle: 'La note secrète', noteIcon: 'lock' },
            });
          },
        },
        defi: {
          label: 'Lancer un défi',
          async run(c, game, seeker) {
            const target = await pickKnower(c, game, seeker, 'Défi');
            const [what, low, high] = c.pick(CHALLENGES);
            game.log.push(`Défi de ${target.name}`);
            await liveScene(c, game, seeker, {
              seconds: 30,
              host: { type: 'title', icon: 'bolt', title: `${what}… avec une intensité de ?/10`, text: `${target.name}, à toi ! (${scaleText(low, high)})` },
              knowerView: (p) => (p.id === target.id
                ? { type: 'wait', icon: 'bolt', title: 'Votre défi', text: `${what} (${scaleText(low, high)})`, note: `${game.secret.note} / 10`, noteTitle: 'Intensité à jouer', noteIcon: 'lock' }
                : null),
            });
          },
        },
        interrogatoire: {
          label: 'Interroger un joueur librement',
          async run(c, game, seeker) {
            const target = await pickKnower(c, game, seeker, 'Interrogatoire');
            game.log.push(`Interrogatoire de ${target.name}`);
            await liveScene(c, game, seeker, {
              seconds: 60,
              host: { type: 'title', icon: 'search', title: `${target.name} est sur la sellette`, text: 'Chercheurs, posez vos questions : il répond en se calant sur la note.' },
            });
          },
        },
      },

      guess: {
        label: 'Donner ma note',
        async run(c, game, seeker) {
          const res = await c.ask({
            players: [seeker],
            time: 40,
            view: { type: 'number', title: 'Votre note', text: 'Quelle est la note secrète ?', min: 1, max: 10, placeholder: '1 à 10' },
            host: { type: 'title', icon: 'medal', title: `${seeker.name} donne sa note…`, text: 'Réponse révélée à la fin de la manche.' },
          });
          game.state.guesses = game.state.guesses || {};
          game.state.times = game.state.times || {};
          if (res[seeker.id] !== undefined) {
            game.state.guesses[seeker.id] = res[seeker.id];
            game.state.times[seeker.id] = game.secondsLeft();
          }
          return 'continue';
        },
      },

      // Temps écoulé : les chercheurs qui n'ont rien donné répondent maintenant.
      async onTimeout(c, game) {
        game.state.guesses = game.state.guesses || {};
        const missing = game.seekers.filter((s) => !(s.id in game.state.guesses) && c.playerById(s.id));
        if (!missing.length) return;
        game.knowersIdle();
        const res = await c.ask({
          players: missing,
          time: 25,
          view: { type: 'number', title: 'Temps écoulé !', text: 'Donnez votre note maintenant.', min: 1, max: 10, placeholder: '1 à 10' },
          host: { type: 'title', icon: 'clock', title: 'Temps écoulé !', text: 'Les chercheurs donnent leur note.' },
        });
        Object.assign(game.state.guesses, res);
      },

      async reveal(c, game) {
        const note = game.secret.note;
        const guesses = game.state.guesses || {};
        const times = game.state.times || {};
        c.everyone({ type: 'wait', icon: 'medal', title: `La note était ${note}/10`, text: 'Regardez l\'écran.' });
        const items = game.seekers.map((s) => {
          const g = guesses[s.id];
          const gap = g === undefined ? Infinity : Math.abs(g - note);
          let pts = gap === 0 ? POINTS.exact : gap === 1 ? POINTS.offByOne : gap === 2 ? POINTS.offByTwo : 0;
          if (gap === 0) {
            pts += Math.round(((times[s.id] || 0) / DURATION) * POINTS.timeBonusMax);
            for (const k of game.knowers) c.addPoints(k.id, POINTS.helpers);
          }
          c.addPoints(s.id, pts);
          return { text: g === undefined ? '—' : `${g} / 10`, author: s, highlight: gap === 0, badge: pts ? `+${pts}` : null, caption: gap === 0 ? 'Note exacte !' : gap === Infinity ? 'Pas de réponse' : `À ${gap} point${gap > 1 ? 's' : ''}` };
        });
        await c.wait(4, { type: 'title', icon: 'medal', title: 'Roulement de tambour…', text: 'La note secrète était…' });
        await c.wait(10, { type: 'cards', title: `La note était ${note} / 10`, text: 'Les réponses des chercheurs', items });
      },
    });
  },
};
