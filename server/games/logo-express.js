// ============================================================================
//  LOGO EXPRESS
//  Le jeu tire une entreprise absurde. Chacun dessine son logo et écrit son
//  slogan, puis tout le monde vote pour sa création préférée.
//  3 manches ; la dernière ("l'appel d'offres final") rapporte double.
// ============================================================================

const COMPANIES = [
  'Pompes funèbres pour plantes vertes',
  'Auto-école pour escargots',
  'Salon de coiffure pour chauves',
  'Agence de voyage pour fantômes',
  'Livraison de nuages à domicile',
  'Coach sportif pour paresseux',
  'Pressing pour chaussettes orphelines',
  'Restaurant gastronomique pour pigeons',
  'Assurance contre les lundis',
  'Location de grands-mères pour le week-end',
  'Banque de bâillements',
  'Site de rencontre pour chaussettes',
  'École de magie pour comptables',
  'Plombier pour sous-marins',
  'Crèche pour dinosaures',
  'Silence vendu en bouteille',
  'Taxi pour tortues pressées',
  'Psychologue pour grille-pains',
  'Parapluies pour poissons',
  'Agence immobilière pour fourmis',
  'Salle de sport pour fantômes',
  'Déménageur de châteaux de sable',
  'Club de lecture pour vampires',
  'Réparation de licornes en panne',
];

const POINTS = { perVote: 100, winnerBonus: 200 };
const TIMES = { intro: 9, company: 6, draw: 100, vote: 35, results: 10 };
const ROUNDS = 3;

module.exports = {
  id: 'logo-express',
  name: 'Logo Express',
  icon: 'palette',
  description: 'Une entreprise absurde, un logo à dessiner et un slogan à trouver. Le meilleur publicitaire gagne.',
  minPlayers: 2,
  maxPlayers: 10,
  duration: '12 min',
  color: '#ff8ad8',

  async run(ctx) {
    const companies = ctx.sample(COMPANIES, ROUNDS);

    ctx.everyone({ type: 'wait', title: 'Logo Express', text: 'Lisez les règles sur l\'écran principal.', icon: 'palette' });
    await ctx.wait(TIMES.intro, {
      type: 'title',
      icon: 'palette',
      title: 'Logo Express',
      text: 'Une agence de pub, des clients absurdes. Dessinez le logo, trouvez le slogan, puis votez pour la meilleure création. '
        + `${POINTS.perVote} points par vote, et la dernière manche compte double !`,
    });

    for (let r = 0; r < ROUNDS; r++) {
      const company = companies[r];
      const final = r === ROUNDS - 1;
      const multiplier = final ? 2 : 1;
      const roundTitle = final ? 'Appel d\'offres final · points doublés' : `Commande n°${r + 1} / ${ROUNDS}`;

      // 1) Le client
      ctx.everyone({ type: 'wait', title: roundTitle, text: 'Un nouveau client arrive…', icon: 'sparkles' });
      await ctx.wait(TIMES.company, { type: 'title', icon: final ? 'trophy' : 'sparkles', title: company, text: roundTitle });

      // 2) Dessin du logo + slogan
      const creations = await ctx.ask({
        time: TIMES.draw,
        view: {
          type: 'draw',
          title: roundTitle,
          text: company,
          note: 'Dessinez le logo de cette entreprise et écrivez son slogan.',
          noteTitle: 'Votre mission',
          noteIcon: 'palette',
          withText: true,
          textPlaceholder: 'Votre slogan…',
          textMaxLength: 60,
        },
        host: { type: 'question', title: roundTitle, text: company },
        doneText: 'Logo envoyé au client. On attend les autres agences…',
      });

      const entries = ctx.shuffle(Object.entries(creations).map(([pid, c]) => ({ pid, image: c.image, slogan: c.text })));
      const sloganText = (e) => (e.slogan ? `« ${e.slogan} »` : '');

      if (entries.length < 2) {
        ctx.everyone({ type: 'wait', title: 'Pas assez de logos', text: 'On passe au client suivant.', icon: 'palette' });
        await ctx.wait(5, { type: 'title', icon: 'palette', title: 'Pas assez de logos', text: 'Il faut au moins deux créations pour voter.' });
        continue;
      }

      // 3) Vote (impossible de voter pour soi)
      const votes = await ctx.ask({
        time: TIMES.vote,
        view: (p) => ({
          type: 'choice',
          title: 'Votez !',
          text: `Le meilleur logo pour : ${company}`,
          options: entries.filter((e) => e.pid !== p.id).map((e) => ({ value: e.pid, image: e.image, label: sloganText(e) })),
        }),
        host: {
          type: 'cards',
          title: 'Votez pour le meilleur logo',
          text: company,
          items: entries.map((e) => ({ image: e.image, text: sloganText(e), small: true })),
        },
        doneText: 'Vote enregistré.',
      });

      // 4) Résultats
      const count = {};
      for (const target of Object.values(votes)) count[target] = (count[target] || 0) + 1;
      const best = Math.max(0, ...Object.values(count));
      for (const e of entries) {
        const n = count[e.pid] || 0;
        ctx.addPoints(e.pid, (n * POINTS.perVote + (best > 0 && n === best ? POINTS.winnerBonus : 0)) * multiplier);
      }

      ctx.everyone((p) => {
        const n = count[p.id] || 0;
        const won = best > 0 && n === best;
        return {
          type: 'wait',
          icon: won ? 'trophy' : 'eye',
          title: won ? 'Contrat décroché !' : `${n} vote${n > 1 ? 's' : ''}`,
          text: won ? 'Le client adore votre logo.' : 'Regardez les résultats sur l\'écran.',
        };
      });
      await ctx.wait(TIMES.results, {
        type: 'cards',
        title: final ? 'Résultats de l\'appel d\'offres' : 'Résultats',
        text: company,
        items: [...entries]
          .sort((a, b) => (count[b.pid] || 0) - (count[a.pid] || 0))
          .map((e) => {
            const n = count[e.pid] || 0;
            return {
              image: e.image,
              text: sloganText(e),
              small: true,
              author: ctx.playerById(e.pid),
              badge: `${n} vote${n > 1 ? 's' : ''}`,
              highlight: best > 0 && n === best,
            };
          }),
      });

      if (r < ROUNDS - 1) await ctx.showScores({ title: 'Scores' });
    }
  },
};
