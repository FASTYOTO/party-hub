// ============================================================================
//  TROUVE LA RÈGLE
//  Une règle secrète est tirée au hasard. Tout le monde la connaît et doit
//  l'appliquer à chaque fois qu'il parle… sauf les chercheurs, qui discutent
//  librement avec les autres pour la découvrir. Quand ils pensent avoir
//  trouvé, ils buzzent depuis leur téléphone : la règle se choisit dans une
//  liste, le serveur vérifie. 3 buzzers par manche, partagés.
// ============================================================================
const { runEnquete } = require('./_enquete');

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

const BUZZERS = 3;
const POINTS = { byBuzzer: [800, 500, 300], timeBonusMax: 400, teammate: 200, keepSecret: 400 };

module.exports = {
  id: 'trouve-la-regle',
  name: 'Trouve la Règle',
  icon: 'scale',
  description: 'Tout le monde applique une règle secrète en parlant. Les chercheurs discutent avec vous pour la démasquer, et ont 3 buzzers.',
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
        + 'Les chercheurs discutent librement avec vous pour la découvrir, puis buzzent depuis leur téléphone pour proposer la règle. 3 buzzers par manche !',
      seekerBrief: 'Posez des questions, faites parler les autres, observez, et buzzez quand vous avez trouvé la règle. 3 buzzers pour toute l\'équipe.',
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

      activities: {},
      menuText: 'Discutez avec les autres et observez. Buzzez quand vous pensez avoir trouvé.',
      investigationText: (game) => `Discutez librement : ${game.seekers.map((p) => p.name).join(' et ')} ${game.seekers.length > 1 ? 'cherchent' : 'cherche'} la règle en vous faisant parler.`,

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
