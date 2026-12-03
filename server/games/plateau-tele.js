// ============================================================================
//  PLATEAU TÉLÉ EN DIRECT
//  Un joueur présente une émission. Les autres remplissent les trous du
//  prompteur sans aucun contexte (juste "un métier", "un objet"…).
//  Le présentateur lit ensuite le texte à voix haute, en direct, en faisant
//  défiler le prompteur depuis son téléphone. On vote pour la meilleure
//  réplique et on applaudit (ou on zappe) le présentateur.
// ============================================================================

// Dans chaque ligne, {catégorie} est un trou à remplir.
const SHOWS = [
  {
    name: 'Le Journal de 20 h',
    lines: [
      'Bonsoir et bienvenue dans votre journal. À la une : {un métier} a été arrêté pour avoir {un verbe à l\'infinitif} en pleine rue.',
      'Selon les témoins, l\'individu criait « {une phrase courte} » en brandissant {un objet}.',
      'Le ministre de {un mot au hasard} a réagi : « C\'est {un adjectif}, mais c\'est la loi. »',
      'La circulation reste perturbée {un lieu}, où des {un animal au pluriel} bloquent toujours la route.',
      'Bonne soirée, et n\'oubliez pas : {un conseil de vie}.',
    ],
  },
  {
    name: 'La Météo',
    lines: [
      'Bonsoir ! Demain, le ciel sera {un adjectif} sur tout le pays.',
      'Attention : des averses de {un aliment au pluriel} sont attendues {un lieu}.',
      'Les températures atteindront {un nombre} degrés, idéal pour {un verbe à l\'infinitif}.',
      'Dans le Sud, le vent soufflera si fort qu\'il pourrait emporter {une célébrité}.',
      'Mon conseil : sortez avec {un objet} et beaucoup de {un sentiment}.',
    ],
  },
  {
    name: 'Stade en Direct',
    lines: [
      'Quelle finale ! L\'équipe des {un animal au pluriel} affrontait celle des {un métier au pluriel}.',
      'Dès la première minute, le capitaine a {un verbe au passé composé} l\'arbitre.',
      'Le but décisif a été marqué avec {une partie du corps}, une première dans l\'histoire du {un sport}.',
      'À la fin du match, l\'entraîneur a déclaré : « {une phrase courte} ».',
      'Le trophée, {un objet}, sera exposé {un lieu}.',
    ],
  },
  {
    name: 'L\'Interview Exclusive',
    lines: [
      'Ce soir, nous recevons {une célébrité}, qui publie un livre intitulé « {un titre de livre} ».',
      'Vous avez vécu dix ans {un lieu}. Qu\'avez-vous appris là-bas ? « Surtout à {un verbe à l\'infinitif}. »',
      'Votre plus grande peur ? « {un objet}, sans hésiter. »',
      'Et votre secret de beauté ? « Un bain de {un liquide} chaque matin. »',
      'Un dernier mot pour nos téléspectateurs ? « {une phrase courte} »',
    ],
  },
  {
    name: 'La Page de Pub',
    lines: [
      'Vous en avez assez de {un problème du quotidien} ?',
      'Découvrez {un nom de produit inventé}, le premier {un objet} qui sait aussi {un verbe à l\'infinitif} !',
      'Testé et approuvé par des {un métier au pluriel} du monde entier.',
      'Effets secondaires possibles : {un symptôme} et une envie soudaine de {un verbe à l\'infinitif}.',
      'Disponible dès demain {un lieu}, pour seulement {un nombre} euros !',
    ],
  },
  {
    name: 'Faits Divers',
    lines: [
      'Insolite : un habitant de {un nom de ville} a découvert {un animal} dans son {un meuble}.',
      'L\'animal se nourrissait exclusivement de {un aliment au pluriel}.',
      'Les pompiers sont intervenus avec {un objet} et beaucoup de {un sentiment}.',
      'Interrogé, le propriétaire a simplement déclaré : « {une phrase courte} ».',
      'L\'animal a été baptisé {un prénom} et possède déjà son propre fan-club.',
    ],
  },
  {
    name: 'Cuisine en Direct',
    lines: [
      'Bienvenue ! Aujourd\'hui, nous préparons un gratin de {un aliment au pluriel}.',
      'Faites d\'abord revenir {un objet} dans du beurre pendant {un nombre} minutes.',
      'Ajoutez une pincée de {une matière}, puis mélangez avec {une partie du corps}.',
      'Le secret du chef ? Toujours {un verbe à l\'infinitif} avant de servir.',
      'Accompagnez le tout d\'un verre de {un liquide}. Bon appétit !',
    ],
  },
  {
    name: 'L\'Horoscope',
    lines: [
      'Bélier : aujourd\'hui, évitez {un objet} et méfiez-vous de {une célébrité}.',
      'Taureau : l\'amour vous attend {un lieu}, sans doute déguisé en {un métier}.',
      'Gémeaux : votre chiffre porte-bonheur est {un nombre} et votre couleur, {une couleur}.',
      'Cancer : une rencontre avec {un animal} va changer votre vie.',
      'Pour tous les signes : pensez à {un verbe à l\'infinitif} avant minuit.',
    ],
  },
];

const FALLBACK = '[silence gêné]';
const APPLAUSE = [
  { value: 'ovation', label: 'Standing ovation', points: 200 },
  { value: 'polite', label: 'Applaudissements polis', points: 100 },
  { value: 'zap', label: 'Je zappe', points: 0 },
];
const POINTS = { perVote: 100, bestBonus: 200 };
const TIMES = { intro: 10, blank: 25, line: 45, vote: 35, applause: 15 };

// "Bonjour {un métier} !" -> ['Bonjour ', { hint: 'un métier' }, ' !']
function parseLine(line) {
  return line.split(/(\{[^}]+\})/).filter(Boolean).map((part) => (part.startsWith('{') ? { hint: part.slice(1, -1) } : part));
}
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

module.exports = {
  id: 'plateau-tele',
  name: 'Plateau Télé en Direct',
  icon: 'tv',
  description: 'Un présentateur lit en direct un prompteur rempli à l\'aveugle par les autres joueurs.',
  minPlayers: 3,
  maxPlayers: 10,
  duration: '15 min',
  color: '#8fd8ff',

  async run(ctx) {
    const roundCount = Math.min(ctx.players.length, 3);
    const presenters = ctx.shuffle(ctx.players).slice(0, roundCount);
    const shows = ctx.sample(SHOWS, roundCount);

    ctx.everyone({ type: 'wait', title: 'Plateau Télé en Direct', text: 'Lisez les règles sur l\'écran principal.', icon: 'tv' });
    await ctx.wait(TIMES.intro, {
      type: 'title',
      icon: 'tv',
      title: 'Plateau Télé en Direct',
      text: 'La rédaction remplit le prompteur sans rien savoir du texte. Le présentateur le lit ensuite en direct, sans l\'avoir vu avant. '
        + 'Votez pour la meilleure réplique et applaudissez votre présentateur !',
    });

    for (let r = 0; r < roundCount; r++) {
      const show = shows[r];
      const presenter = ctx.playerById(presenters[r].id) || ctx.pick(ctx.players);
      const writers = ctx.shuffle(ctx.players.filter((p) => p.id !== presenter.id));
      const roundTitle = `Émission ${r + 1} / ${roundCount}`;

      const lines = show.lines.map(parseLine);
      const blanks = lines.flat().filter((s) => typeof s !== 'string');
      blanks.forEach((b, i) => { b.writer = writers[i % writers.length]; });

      // 1) Annonce
      ctx.everyone((p) => (p.id === presenter.id
        ? { type: 'wait', icon: 'mic', title: 'Vous présentez !', text: 'Préparez votre plus belle voix de présentateur. Ne regardez pas l\'écran principal.' }
        : { type: 'wait', icon: 'pencil', title: 'Vous êtes à la rédaction', text: 'Remplissez les trous du prompteur… sans savoir de quoi parle l\'émission.' }));
      await ctx.wait(7, { type: 'title', icon: 'tv', title: show.name, text: `${roundTitle} · Présenté par ${presenter.name}` });

      // 2) La rédaction remplit les trous, vague par vague (un trou par rédacteur à chaque vague)
      const waves = Math.ceil(blanks.length / writers.length);
      for (let w = 0; w < waves; w++) {
        const wave = blanks.slice(w * writers.length, (w + 1) * writers.length);
        const answers = await ctx.ask({
          time: TIMES.blank,
          players: wave.map((b) => b.writer),
          view: (p) => {
            const b = wave.find((x) => x.writer.id === p.id);
            return {
              type: 'text',
              maxLength: 40,
              title: `Prompteur · trou ${w + 1} / ${waves}`,
              text: `Écrivez ${b.hint}`,
              placeholder: capitalize(b.hint),
              hint: 'Sans contexte ! Répondez vite, le plus drôle possible.',
              rememberPrompt: capitalize(b.hint),
            };
          },
          host: {
            type: 'question',
            title: `Préparation du direct · ${w + 1} / ${waves}`,
            text: `La rédaction remplit le prompteur de ${presenter.name}…`,
          },
          doneText: 'Noté ! Le trou suivant arrive…',
        });
        for (const b of wave) b.fill = answers[b.writer.id] || FALLBACK;
      }

      // 3) Le direct : le présentateur fait défiler le prompteur
      const segments = (line) => line.map((s) => (typeof s === 'string' ? s : { fill: s.fill, author: s.writer }));
      const plain = (line) => line.map((s) => (typeof s === 'string' ? s : s.fill)).join('');
      ctx.everyone((p) => (p.id === presenter.id ? null : { type: 'wait', icon: 'tv', title: 'C\'est l\'heure du direct !', text: `Écoutez ${presenter.name} et regardez l'écran.` }));
      for (let i = 0; i < lines.length; i++) {
        const last = i === lines.length - 1;
        await ctx.ask({
          time: TIMES.line,
          players: [presenter],
          view: {
            type: 'choice',
            title: `À l'antenne · ${i + 1} / ${lines.length}`,
            text: plain(lines[i]),
            hint: 'Lisez à voix haute avec le ton d\'un vrai présentateur, puis passez à la suite.',
            options: [{ value: 'next', label: last ? 'Rendre l\'antenne' : 'Phrase suivante' }],
          },
          host: { type: 'prompter', title: show.name, presenter, current: i, lines: lines.map(segments) },
        });
      }

      // 4) Vote : meilleure réplique (impossible de voter pour soi)
      const filled = ctx.shuffle(blanks.filter((b) => b.fill !== FALLBACK));
      if (filled.length >= 2) {
        const votes = await ctx.ask({
          time: TIMES.vote,
          view: (p) => {
            const options = filled.filter((b) => b.writer.id !== p.id).map((b, k) => ({ value: String(blanks.indexOf(b)), label: `« ${b.fill} »` }));
            return options.length ? { type: 'choice', title: 'Meilleure réplique', text: 'Quel trou vous a fait le plus rire ?', options } : null;
          },
          host: {
            type: 'cards',
            title: 'Meilleure réplique',
            text: show.name,
            items: filled.map((b) => ({ text: `« ${b.fill} »`, caption: capitalize(b.hint) })),
          },
          doneText: 'Vote enregistré.',
        });

        const count = {};
        for (const idx of Object.values(votes)) count[idx] = (count[idx] || 0) + 1;
        const best = Math.max(0, ...Object.values(count));
        for (const b of filled) {
          const n = count[blanks.indexOf(b)] || 0;
          ctx.addPoints(b.writer.id, n * POINTS.perVote + (best > 0 && n === best ? POINTS.bestBonus : 0));
        }

        ctx.everyone({ type: 'wait', icon: 'eye', title: 'Résultats', text: 'Regardez l\'écran.' });
        await ctx.wait(9, {
          type: 'cards',
          title: 'Les répliques préférées',
          text: show.name,
          items: [...filled]
            .sort((a, b) => (count[blanks.indexOf(b)] || 0) - (count[blanks.indexOf(a)] || 0))
            .slice(0, 6)
            .map((b) => {
              const n = count[blanks.indexOf(b)] || 0;
              return { text: `« ${b.fill} »`, caption: capitalize(b.hint), author: b.writer, badge: `${n} vote${n > 1 ? 's' : ''}`, highlight: best > 0 && n === best };
            }),
        });
      }

      // 5) Applaudimètre pour le présentateur
      const applause = await ctx.ask({
        time: TIMES.applause,
        players: writers,
        view: { type: 'choice', title: 'Applaudimètre', text: `Que pensez-vous de la prestation de ${presenter.name} ?`, options: APPLAUSE.map(({ value, label }) => ({ value, label })) },
        host: { type: 'question', title: 'Applaudimètre', text: `Votez pour la prestation de ${presenter.name} !` },
        doneText: 'Merci pour le présentateur !',
      });
      const tally = Object.fromEntries(APPLAUSE.map((a) => [a.value, 0]));
      for (const v of Object.values(applause)) tally[v] += 1;
      ctx.addPoints(presenter.id, APPLAUSE.reduce((sum, a) => sum + a.points * tally[a.value], 0));

      ctx.everyone({ type: 'wait', icon: 'mic', title: 'Applaudimètre', text: 'Regardez l\'écran.' });
      await ctx.wait(7, {
        type: 'bars',
        title: 'Applaudimètre',
        text: `Prestation de ${presenter.name}`,
        items: APPLAUSE.map((a) => ({ label: a.label, value: tally[a.value], highlight: a.value === 'ovation' })),
      });

      if (r < roundCount - 1) await ctx.showScores({ title: 'Scores' });
    }
  },
};
