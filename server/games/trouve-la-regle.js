// ============================================================================
//  TROUVE LA RÈGLE
//  Une règle secrète est tirée au hasard. Tout le monde la connaît et doit
//  l'appliquer à chaque fois qu'il parle… sauf les chercheurs. Depuis leur
//  téléphone, les chercheurs lancent des activités pour faire parler les
//  autres (question sur un thème, dessin, débat, interrogatoire…) et buzzent
//  quand ils pensent avoir trouvé : la règle se choisit dans une liste, le
//  serveur vérifie. 3 buzzers par manche, partagés entre les chercheurs.
// ============================================================================
const { runEnquete, pickKnower, pickOption, liveScene, drawingScene } = require('./_enquete');

const RULES = [
  'La première lettre de chaque phrase suit l\'alphabet dans l\'ordre',
  'Parler seulement quand les chercheurs ne vous regardent pas',
  'Placer le nom d\'une musique à chaque fois que vous parlez',
  'Ne pas lâcher un seul rire de la partie',
  'Crier chaque début de phrase',
  'Répéter le dernier mot du chercheur quand il vous parle',
  'Ne pas dire la lettre « D »',
  'Commencer chaque phrase par « Franchement »',
  'Terminer chaque phrase par « n\'est-ce pas ? »',
  'Parler toujours à la troisième personne',
  'Faire un compliment avant chaque réponse',
  'Répéter deux fois le dernier mot de chaque phrase',
  'Inclure un nom de couleur dans chaque phrase',
  'Ne parler qu\'au futur',
  'Remplacer tous les verbes par « faire »',
  'Dire « euh » après chaque mot',
  'Utiliser au moins un synonyme compliqué par phrase',
  'Ne jamais utiliser le mot « je »',
  'Parler uniquement à la forme négative',
  'Utiliser une onomatopée par phrase',
  'Employer un mot qui commence par la même lettre que son prénom',
  'Toucher la table avant de parler',
  'Regarder quelqu\'un au hasard en parlant',
  'Lever la main comme à l\'école avant de parler',
  'Faire un geste exagéré à chaque mot important',
  'Hocher la tête en permanence',
  'Croiser les bras dès que quelqu\'un vous regarde',
  'Parler comme un présentateur télé',
  'Chuchoter tout le temps',
  'Parler très lentement, mot par mot',
  'Accélérer de plus en plus dans la même phrase',
  'Parler comme si vous racontiez un secret',
  'Poser une question à chaque phrase',
  'Répondre par deux phrases très courtes',
  'Commencer chaque phrase par un connecteur logique (donc, alors, cependant…)',
  'Finir chaque phrase par le prénom d\'un joueur',
  'Utiliser une comparaison absurde par phrase',
  'Corriger sa phrase à voix haute après l\'avoir dite',
];

const QUESTIONS = {
  'Cuisine': ['Quel est le pire plat que tu aies mangé ?', 'Décris ton petit-déjeuner idéal.', 'Quelle recette sais-tu vraiment faire ?', 'Sucré ou salé, et pourquoi ?', 'Qu\'est-ce que tu ne mangeras jamais ?'],
  'Voyages': ['Raconte ton pire voyage.', 'Où partirais-tu demain avec un billet gratuit ?', 'Quel pays ne te tente pas du tout ?', 'Plutôt plage ou montagne ? Défends ton choix.', 'Quel est le plus bel endroit que tu aies vu ?'],
  'Enfance': ['Quel était ton dessin animé préféré ?', 'Quelle bêtise as-tu faite enfant ?', 'Que voulais-tu faire comme métier petit ?', 'Raconte un souvenir d\'école.', 'Quel jouet aurais-tu voulu avoir ?'],
  'Cinéma et séries': ['Quel film peux-tu revoir mille fois ?', 'Quelle série recommanderais-tu à tout le monde ?', 'Quel personnage aimerais-tu être ?', 'Quel film t\'a fait pleurer ?', 'Quelle fin de série t\'a déçu ?'],
  'Si tu étais…': ['Si tu étais un animal, lequel serais-tu ?', 'Si tu étais invisible une journée, que ferais-tu ?', 'Si tu gagnais au loto, que ferais-tu en premier ?', 'Si tu étais président, quelle serait ta première loi ?', 'Si tu pouvais dîner avec quelqu\'un, qui choisirais-tu ?'],
  'Absurde': ['Comment expliquerais-tu Internet à un chevalier ?', 'Quel serait le pire super-pouvoir ?', 'Que ferais-tu si tu te réveillais en pingouin ?', 'Invente une nouvelle fête nationale.', 'Vends-nous un parapluie troué.'],
};

const DEBATES = [
  'Les chaussettes avec des sandales', 'L\'ananas sur la pizza', 'Se lever à 6 h le week-end', 'Les films doublés en français',
  'Mettre le lait avant les céréales', 'Les réveillons en famille', 'Le télétravail', 'Les vacances au camping', 'Les licornes existent',
];

const DRAW_WORDS = ['Un dragon', 'Une fusée', 'Un château fort', 'Un pique-nique', 'Un robot cuisinier', 'Une île déserte', 'Un concert', 'Un super-héros', 'Un monstre sous le lit', 'Une soirée pyjama'];

const STORY_STARTS = [
  'Ce matin-là, en ouvrant le frigo, j\'ai trouvé…', 'Il était une fois un pigeon qui voulait devenir pilote…',
  'Le jour où j\'ai rencontré le président, …', 'Dans la cave de mamie, il y avait une porte secrète…',
];

const BUZZERS = 3;
const POINTS = { byBuzzer: [800, 500, 300], timeBonusMax: 400, teammate: 200, keepSecret: 400 };

module.exports = {
  id: 'trouve-la-regle',
  name: 'Trouve la Règle',
  icon: 'scale',
  description: 'Tout le monde applique une règle secrète en parlant. Les chercheurs lancent questions, dessins et débats pour la démasquer.',
  minPlayers: 3,
  maxPlayers: 10,
  duration: '20 min',
  color: '#e08a4f',

  run(ctx) {
    return runEnquete(ctx, {
      name: 'Trouve la Règle',
      icon: 'scale',
      rounds: 3,
      rules: 'Une règle secrète est tirée au hasard. Tout le monde doit l\'appliquer à chaque fois qu\'il parle… sauf les chercheurs, qui ne la connaissent pas. '
        + 'Les chercheurs lancent des activités depuis leur téléphone pour vous faire parler, puis buzzent pour proposer la règle. 3 buzzers par manche !',
      seekerBrief: 'Lancez des activités pour faire parler les autres, observez, et buzzez quand vous avez trouvé la règle. 3 buzzers pour toute l\'équipe.',
      knowerHint: 'Appliquez la règle à chaque fois que vous parlez, sans vous faire griller !',
      seekerCount: (n) => (n >= 6 ? 2 : 1),

      newSecret: (c) => {
        const rule = c.pick(RULES);
        return { rule, options: c.shuffle([rule, ...c.sample(RULES.filter((x) => x !== rule), 7)]) };
      },
      knowerNote: (secret) => ({ note: secret.rule, noteTitle: 'La règle secrète', noteIcon: 'lock' }),
      status: (game) => {
        const left = BUZZERS - (game.state.buzzed || 0);
        return `${left} buzzer${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''} · ${Math.ceil(game.secondsLeft() / 60)} min`;
      },
      isOver: (game) => !!game.state.found || (game.state.buzzed || 0) >= BUZZERS,

      activities: {
        question: {
          label: 'Poser une question sur un thème',
          async run(c, game, seeker) {
            const theme = await pickOption(c, game, seeker, 'Question', 'Choisissez un thème', Object.keys(QUESTIONS));
            const target = await pickKnower(c, game, seeker, 'Question');
            const q = c.pick(QUESTIONS[theme]);
            game.log.push(`Question à ${target.name}`);
            await liveScene(c, game, seeker, { host: { type: 'title', icon: 'mic', title: q, text: `${target.name}, réponds à voix haute ! (${theme})` } });
          },
        },
        interrogatoire: {
          label: 'Interroger un joueur librement',
          async run(c, game, seeker) {
            const target = await pickKnower(c, game, seeker, 'Interrogatoire');
            game.log.push(`Interrogatoire de ${target.name}`);
            await liveScene(c, game, seeker, { seconds: 60, host: { type: 'title', icon: 'search', title: `${target.name} est sur la sellette`, text: 'Chercheurs, posez-lui toutes les questions que vous voulez !' } });
          },
        },
        dessin: {
          label: 'Faire dessiner un joueur',
          async run(c, game, seeker) {
            const drawer = await pickKnower(c, game, seeker, 'Dessin');
            const word = c.pick(DRAW_WORDS);
            await drawingScene(c, game, seeker, { drawer, prompt: `Dessinez : ${word}`, publicPrompt: word, extraNote: { note: game.secret.rule, noteTitle: 'Gardez la règle en tête', noteIcon: 'lock' } });
          },
        },
        debat: {
          label: 'Lancer un débat',
          async run(c, game, seeker) {
            const pair = c.sample(game.knowers.filter((k) => c.playerById(k.id)), 2);
            const [pour, contre] = pair.length === 2 ? pair : [pair[0], seeker];
            const topic = c.pick(DEBATES);
            game.log.push('Débat');
            await liveScene(c, game, seeker, { host: { type: 'title', icon: 'megaphone', title: `Débat : ${topic}`, text: `${pour.name} est POUR, ${contre.name} est CONTRE. À vous !` } });
          },
        },
        histoire: {
          label: 'Histoire à la chaîne',
          async run(c, game, seeker) {
            const order = c.shuffle(c.players).map((p) => p.name).join(', puis ');
            game.log.push('Histoire à la chaîne');
            await liveScene(c, game, seeker, { seconds: 60, host: { type: 'title', icon: 'scroll', title: c.pick(STORY_STARTS), text: `Une phrase chacun, dans l'ordre : ${order}.` } });
          },
        },
      },

      guess: {
        label: 'Buzzer : proposer la règle',
        async run(c, game, seeker) {
          game.state.buzzed = (game.state.buzzed || 0) + 1;
          const left = BUZZERS - game.state.buzzed;
          game.state.wrong = game.state.wrong || [];
          const options = game.secret.options.filter((o) => !game.state.wrong.includes(o));
          const res = await c.ask({
            players: [seeker],
            time: 40,
            view: {
              type: 'choice', title: `Buzzer ${game.state.buzzed} / ${BUZZERS}`, text: 'Quelle est la règle ?',
              options: options.map((o) => ({ value: o, label: o })),
            },
            host: { type: 'title', icon: 'bolt', title: `${seeker.name} buzze !`, text: 'Silence… il propose une règle.' },
          });
          const answer = res[seeker.id];
          if (answer === game.secret.rule) {
            game.state.found = seeker;
            game.state.foundBuzz = game.state.buzzed - 1;
            game.state.foundTime = game.secondsLeft();
            return 'found';
          }
          if (answer) game.state.wrong.push(answer);
          c.everyone({ type: 'wait', icon: 'bolt', title: 'Raté !', text: 'Regardez l\'écran.' });
          await c.wait(6, {
            type: 'title', icon: 'bolt', title: 'Mauvaise réponse !',
            text: `${answer ? `« ${answer} » n'est pas la règle.` : 'Pas de réponse.'} ${left} buzzer${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}.`,
          });
          return 'continue';
        },
      },

      async reveal(c, game) {
        const s = game.state;
        c.everyone({ type: 'wait', icon: 'scale', title: s.found ? 'Règle trouvée !' : 'Règle non trouvée', text: 'Regardez l\'écran.' });
        if (s.found) {
          const bonus = Math.round((s.foundTime / (Number(process.env.ENQUETE_DUREE) || 300)) * POINTS.timeBonusMax);
          c.addPoints(s.found.id, POINTS.byBuzzer[s.foundBuzz] + bonus);
          for (const k of game.seekers) if (k.id !== s.found.id) c.addPoints(k.id, POINTS.teammate);
        } else {
          for (const k of game.knowers) c.addPoints(k.id, POINTS.keepSecret);
        }
        await c.wait(9, {
          type: 'title',
          icon: s.found ? 'checkCircle' : 'lock',
          title: s.found ? `${s.found.name} a trouvé la règle !` : 'Les chercheurs n\'ont pas trouvé !',
          text: `La règle était : ${game.secret.rule}`,
        });
      },
    });
  },
};
