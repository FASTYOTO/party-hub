// Jeu de démonstration : utilise toutes les briques du moteur (texte, dessin, vote, scores).
// Il sert à tester le hub et de point de départ pour les vrais jeux.

const TEXT_PROMPTS = [
  'Le pire nom pour un chat',
  'Ce qu\'il ne faut jamais dire à un premier rendez-vous',
  'Le slogan d\'une boulangerie tenue par des vampires',
  'Une nouvelle matière obligatoire à l\'école',
  'Le titre du prochain best-seller de votre grand-mère',
  'Une excuse pour ne pas aller au travail lundi',
  'Le nom d\'un parfum qui sent le métro',
];

const DRAW_PROMPTS = [
  'Un chat astronaute',
  'Le pire super-héros du monde',
  'Une baguette qui fait du sport',
  'Le monstre caché sous votre lit',
  'Un robot qui a le mal de mer',
];

module.exports = {
  id: 'bac-a-sable',
  name: 'Bac à Sable',
  icon: 'flask',
  description: 'Le jeu de démo : on écrit, on dessine et on vote pour la meilleure idée.',
  minPlayers: 2,
  maxPlayers: 10,
  duration: '5 min',
  color: '#6b8cff',

  async run(ctx) {
    const [textA, textB] = ctx.sample(TEXT_PROMPTS, 2);
    const rounds = [
      { kind: 'text', prompt: textA },
      { kind: 'draw', prompt: ctx.pick(DRAW_PROMPTS) },
      { kind: 'text', prompt: textB },
    ];

    await ctx.wait(6, {
      type: 'title',
      title: 'Bac à Sable',
      icon: 'flask',
      text: 'Répondez sur votre téléphone, puis votez pour votre réponse préférée. 100 points par vote !',
    });

    for (let i = 0; i < rounds.length; i++) {
      const { kind, prompt } = rounds[i];
      const title = `Manche ${i + 1} / ${rounds.length}`;

      // 1) Tout le monde répond
      const answers = await ctx.ask({
        view: kind === 'text'
          ? { type: 'text', title, text: prompt, placeholder: 'Votre réponse…', maxLength: 60 }
          : { type: 'draw', title, text: `Dessinez : ${prompt}`, withText: true, textPlaceholder: 'Un titre ? (optionnel)' },
        host: { type: 'question', title, text: kind === 'text' ? prompt : `Dessinez : ${prompt}` },
        time: kind === 'text' ? 60 : 90,
      });

      const entries = ctx.shuffle(
        Object.entries(answers).map(([pid, a]) => (typeof a === 'string' ? { pid, text: a } : { pid, image: a.image, text: a.text })),
      );

      if (entries.length < 2) {
        await ctx.wait(4, { type: 'title', title: 'Pas assez de réponses', text: 'On passe à la suite…' });
        continue;
      }

      // 2) Tout le monde vote (impossible de voter pour soi)
      const votes = await ctx.ask({
        view: (p) => ({
          type: 'choice',
          title: 'Votez !',
          text: prompt,
          options: entries.filter((e) => e.pid !== p.id).map((e) => ({ value: e.pid, label: e.text, image: e.image })),
        }),
        host: { type: 'cards', title: 'Votez pour votre préférée !', text: prompt, items: entries.map((e) => ({ text: e.text, image: e.image })) },
        time: 30,
      });

      // 3) Résultats
      const count = {};
      for (const target of Object.values(votes)) count[target] = (count[target] || 0) + 1;
      for (const e of entries) ctx.addPoints(e.pid, (count[e.pid] || 0) * 100);
      const best = Math.max(0, ...Object.values(count));

      await ctx.wait(9, {
        type: 'cards',
        title: 'Résultats',
        text: prompt,
        items: [...entries]
          .sort((a, b) => (count[b.pid] || 0) - (count[a.pid] || 0))
          .map((e) => ({
            text: e.text,
            image: e.image,
            author: ctx.playerById(e.pid),
            badge: `${count[e.pid] || 0} vote${(count[e.pid] || 0) > 1 ? 's' : ''}`,
            highlight: best > 0 && (count[e.pid] || 0) === best,
          })),
      });

      if (i < rounds.length - 1) await ctx.showScores({ title: 'Scores' });
    }
  },
};
