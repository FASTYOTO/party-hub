// ============================================================================
//  FAUX TÉMOINS
//  Un crime absurde. Chaque témoin reçoit en secret un vrai détail du crime et
//  écrit son alibi en le glissant subtilement. Le coupable, lui, n'a aucun
//  indice : il improvise. Tout le monde vote pour démasquer le menteur.
//  Démasqué, le coupable a une dernière chance : retrouver le détail secret
//  grâce aux témoignages pour s'échapper.
// ============================================================================

// Chaque affaire : le crime, le détail secret (question + bonne réponse + leurres)
// et trois autres détails distribués aux témoins.
const CRIMES = [
  {
    crime: 'Quelqu\'un a volé tous les cornichons du village.',
    question: 'Où le crime a-t-il eu lieu ?',
    answer: 'À la fromagerie',
    decoys: ['À la piscine municipale', 'À la bibliothèque', 'Chez le coiffeur'],
    secret: 'Le crime a eu lieu à la fromagerie.',
    clues: [
      'Le voleur portait des chaussons en forme de canard.',
      'On a entendu quelqu\'un chanter de l\'opéra pendant le vol.',
      'Une forte odeur de vinaigre flottait dans la rue.',
    ],
  },
  {
    crime: 'La statue du maire a été repeinte en rose fluo pendant la nuit.',
    question: 'Avec quoi a-t-elle été repeinte ?',
    answer: 'Du vernis à ongles',
    decoys: ['De la confiture de fraise', 'Des feutres', 'Du rouge à lèvres'],
    secret: 'La statue a été repeinte avec du vernis à ongles.',
    clues: [
      'Des paillettes ont été retrouvées sur le trottoir.',
      'Un pigeon a assisté à toute la scène.',
      'Le coupable a laissé un mot : « C\'est plus joli comme ça ».',
    ],
  },
  {
    crime: 'Le gâteau d\'anniversaire de mamie a disparu juste avant les bougies.',
    question: 'Comment le gâteau a-t-il été emporté ?',
    answer: 'Dans une poussette',
    decoys: ['Dans un sac de golf', 'Sur un skateboard', 'Dans une valise à roulettes'],
    secret: 'Le gâteau a été emporté dans une poussette.',
    clues: [
      'Il y avait de la crème jusque sur le plafond.',
      'Le chien de la famille a aboyé trois fois.',
      'On a retrouvé une bougie dans le pot de fleurs.',
    ],
  },
  {
    crime: 'Tous les nains de jardin du quartier ont été retrouvés sur le toit de la mairie.',
    question: 'À quelle heure ?',
    answer: 'À 3 h du matin',
    decoys: ['À midi pile', 'À 17 h, à l\'heure du goûter', 'À 22 h'],
    secret: 'Les nains ont été déplacés à 3 h du matin.',
    clues: [
      'Une échelle de pompier a disparu la même nuit.',
      'Un des nains porte des lunettes de soleil toutes neuves.',
      'Le voisin a entendu des rires étouffés.',
    ],
  },
  {
    crime: 'Quelqu\'un a remplacé tout le sucre de la boulangerie par du sel.',
    question: 'Quel jour est-ce arrivé ?',
    answer: 'Le jour de la fête des crêpes',
    decoys: ['Le jour de Noël', 'Le jour de la rentrée', 'Le premier avril'],
    secret: 'C\'est arrivé le jour de la fête des crêpes.',
    clues: [
      'Le boulanger a pleuré dans sa pâte.',
      'Des traces de farine mènent jusqu\'à la poste.',
      'Le coupable portait une toque beaucoup trop grande.',
    ],
  },
  {
    crime: 'Le perroquet du zoo insulte maintenant tous les visiteurs en latin.',
    question: 'Qui a été vu près de la cage ?',
    answer: 'Un faux vétérinaire',
    decoys: ['Un clown', 'Un livreur de pizza', 'Un moine'],
    secret: 'Un faux vétérinaire a été vu près de la cage.',
    clues: [
      'Le perroquet imite aussi une sonnerie de téléphone.',
      'Un sac de graines de tournesol a disparu.',
      'Le gardien dormait dans un hamac.',
    ],
  },
  {
    crime: 'La cloche de l\'église joue un générique de dessin animé toutes les heures.',
    question: 'Qu\'a-t-on retrouvé dans le clocher ?',
    answer: 'Une enceinte Bluetooth',
    decoys: ['Un trombone', 'Un chat qui chante faux', 'Une boîte à musique'],
    secret: 'On a retrouvé une enceinte Bluetooth dans le clocher.',
    clues: [
      'Les pigeons du clocher dansent depuis lundi.',
      'Le curé fredonne la mélodie sans s\'en rendre compte.',
      'Un long câble traverse toute la place du marché.',
    ],
  },
  {
    crime: 'Le trophée de pétanque du village a été échangé contre une pastèque.',
    question: 'Où le trophée a-t-il été caché ?',
    answer: 'Dans le congélateur de la cantine',
    decoys: ['Sous le pont', 'Dans la fontaine', 'Au fond du lavoir'],
    secret: 'Le trophée est caché dans le congélateur de la cantine.',
    clues: [
      'La pastèque porte une petite moustache dessinée au feutre.',
      'Les boules de pétanque ont été peintes en jaune.',
      'Le coupable connaissait le code de la porte de la cantine.',
    ],
  },
  {
    crime: 'Quelqu\'un a rempli la piscine municipale de soupe aux légumes.',
    question: 'Quel légume dominait dans la soupe ?',
    answer: 'Le poireau',
    decoys: ['La carotte', 'Le brocoli', 'Le navet'],
    secret: 'La soupe contenait surtout du poireau.',
    clues: [
      'Le maître-nageur a demandé du sel.',
      'Une louche géante a été volée au restaurant.',
      'Il a fallu trois camions-citernes pour tout remplir.',
    ],
  },
  {
    crime: 'Le sapin de la grande place a été décoré uniquement avec des chaussettes sales.',
    question: 'Combien de chaussettes y avait-il ?',
    answer: 'Exactement 247',
    decoys: ['Exactement 12', 'Exactement 1 000', 'Exactement 58'],
    secret: 'Il y avait exactement 247 chaussettes dans le sapin.',
    clues: [
      'Aucune chaussette n\'avait sa paire.',
      'Ça sentait le fromage à cinquante mètres.',
      'Une des chaussettes porte des initiales brodées.',
    ],
  },
  {
    crime: 'Le GPS de toutes les voitures du village n\'indique plus qu\'une destination : la mer.',
    question: 'Comment le coupable a-t-il fait ?',
    answer: 'Avec une télécommande géante',
    decoys: ['Avec un aimant', 'En parlant gentiment aux voitures', 'Avec un ordinateur des années 90'],
    secret: 'Le coupable a utilisé une télécommande géante.',
    clues: [
      'Le garagiste a aperçu un drôle de chapeau de pêcheur.',
      'Toutes les radios diffusent des cris de mouettes.',
      'Une bouée a été laissée sur le capot de la voiture du maire.',
    ],
  },
  {
    crime: 'Le chat de la mairie a été élu maire à la place du maire.',
    question: 'Qu\'a-t-on promis aux électeurs ?',
    answer: 'Des croquettes gratuites',
    decoys: ['Une piscine à balles', 'La semaine de deux jours', 'Des siestes obligatoires'],
    secret: 'On a promis des croquettes gratuites aux électeurs.',
    clues: [
      'Les bulletins de vote étaient tous griffés.',
      'Le chat portait une écharpe tricolore.',
      'Le dépouillement s\'est fait sous un lampadaire.',
    ],
  },
];

const POINTS = {
  goodVote: 300, // un témoin qui vote pour le coupable
  undetected: 500, // le coupable n'est pas démasqué
  perFooled: 100, // ... + par témoin qui ne l'a pas désigné
  escape: 400, // le coupable démasqué retrouve le détail secret
};

const TIMES = { intro: 12, crime: 7, alibi: 80, vote: 45, escape: 25 };

module.exports = {
  id: 'faux-temoins',
  name: 'Faux Témoins',
  icon: 'mask',
  description: 'Un crime absurde, un coupable sans indice. Écrivez votre alibi et démasquez le menteur.',
  minPlayers: 3,
  maxPlayers: 10,
  duration: '15 min',
  color: '#ff9a6b',

  async run(ctx) {
    const players = ctx.players;
    // Une affaire par joueur (chacun est coupable une fois), entre 3 et 5 manches.
    const roundCount = Math.max(3, Math.min(5, players.length));
    const crimes = ctx.sample(CRIMES, roundCount);
    const culprits = [];
    while (culprits.length < roundCount) culprits.push(...ctx.shuffle(players));

    ctx.everyone({ type: 'wait', title: 'Faux Témoins', text: 'Lisez les règles sur l\'écran principal.', icon: 'mask' });
    await ctx.wait(TIMES.intro, {
      type: 'title',
      icon: 'mask',
      title: 'Faux Témoins',
      text: 'Un crime a été commis. Chaque témoin reçoit un vrai détail du crime et doit le glisser dans son alibi. '
        + 'Le coupable, lui, n\'a aucun indice : il improvise. Votez pour démasquer le menteur !',
    });

    for (let r = 0; r < roundCount; r++) {
      const c = crimes[r];
      const culprit = ctx.playerById(culprits[r].id) || ctx.pick(ctx.players);
      const witnesses = ctx.shuffle(ctx.players.filter((p) => p.id !== culprit.id));
      const caseTitle = `Affaire n°${r + 1} / ${roundCount}`;

      // Le détail secret est toujours confié à au moins un témoin.
      const clueList = [c.secret, ...ctx.shuffle(c.clues)];
      const clueOf = Object.fromEntries(witnesses.map((w, i) => [w.id, clueList[i % clueList.length]]));

      // 1) Le crime
      ctx.everyone({ type: 'wait', title: caseTitle, text: 'Regardez l\'écran : un crime a été commis…', icon: 'scroll' });
      await ctx.wait(TIMES.crime, { type: 'title', icon: 'scroll', title: c.crime, text: `${caseTitle} · Un coupable se cache parmi vous…` });

      // 2) Les alibis
      const alibis = await ctx.ask({
        time: TIMES.alibi,
        view: (p) => (p.id === culprit.id
          ? {
            type: 'text', multiline: true, maxLength: 140, placeholder: 'Votre alibi…',
            title: caseTitle, text: c.crime,
            note: 'Vous êtes le coupable ! Vous n\'avez aucun indice : inventez un alibi crédible et fondez-vous dans la masse.',
            noteTitle: 'Votre rôle', noteIcon: 'mask', noteTone: 'danger',
          }
          : {
            type: 'text', multiline: true, maxLength: 140, placeholder: 'Votre alibi…',
            title: caseTitle, text: c.crime,
            note: clueOf[p.id], noteTitle: 'Votre indice secret', noteIcon: 'search',
            hint: 'Glissez cet indice dans votre alibi : assez pour prouver que vous étiez là, pas trop pour ne pas aider le coupable.',
          }),
        host: { type: 'question', title: caseTitle, text: c.crime },
        doneText: 'Alibi enregistré. On attend les autres…',
      });

      const testimony = (p) => alibis[p.id] || '(Aucun témoignage… très suspect.)';
      const ordered = ctx.shuffle(ctx.players);

      // 3) Le vote
      const votes = await ctx.ask({
        time: TIMES.vote,
        view: (p) => ({
          type: 'choice',
          title: 'Qui est le coupable ?',
          text: 'Lisez les alibis sur l\'écran, puis désignez le menteur.',
          options: ordered.filter((o) => o.id !== p.id).map((o) => ({ value: o.id, label: `${o.name} · « ${testimony(o)} »` })),
        }),
        host: {
          type: 'cards',
          title: 'Qui ment ?',
          text: c.crime,
          items: ordered.map((p) => ({ text: testimony(p), author: p, small: true })),
        },
        doneText: 'Vote enregistré.',
      });

      ctx.everyone({ type: 'wait', title: 'Les votes sont clos', text: 'Regardez l\'écran !', icon: 'ballot' });

      const count = {};
      for (const target of Object.values(votes)) count[target] = (count[target] || 0) + 1;
      const max = Math.max(0, ...Object.values(count));
      const culpritVotes = count[culprit.id] || 0;
      const caught = culpritVotes > 0 && culpritVotes === max;

      for (const w of witnesses) if (votes[w.id] === culprit.id) ctx.addPoints(w.id, POINTS.goodVote);

      await ctx.wait(8, {
        type: 'bars',
        title: 'Les votes',
        text: c.crime,
        items: ctx.players
          .map((p) => ({ label: p.name, value: count[p.id] || 0, author: p }))
          .sort((a, b) => b.value - a.value),
      });

      // 4) La révélation
      await ctx.wait(7, {
        type: 'title',
        icon: caught ? 'lock' : 'mask',
        title: caught ? `${culprit.name} était le coupable !` : `Raté ! Le coupable était ${culprit.name}`,
        text: caught
          ? 'Démasqué… mais il reste une dernière chance de s\'échapper !'
          : 'Personne ne l\'a vu venir. Il repart les poches pleines.',
      });

      if (!caught) {
        const fooled = witnesses.filter((w) => votes[w.id] !== culprit.id).length;
        ctx.addPoints(culprit.id, POINTS.undetected + POINTS.perFooled * fooled);
      } else {
        // 5) Dernière chance : retrouver le détail secret grâce aux témoignages
        const options = ctx.shuffle([c.answer, ...c.decoys]);
        ctx.everyone((p) => (p.id === culprit.id ? null : { type: 'wait', title: `${culprit.name} tente de s'échapper…`, text: 'Croisez les doigts !', icon: 'door' }));
        const escape = await ctx.ask({
          time: TIMES.escape,
          players: [culprit],
          view: {
            type: 'choice',
            title: 'Dernière chance',
            text: c.question,
            note: 'Trouvez le bon détail grâce aux alibis des témoins pour vous échapper.',
            noteTitle: 'Évasion', noteIcon: 'door', noteTone: 'danger',
            options: options.map((o) => ({ value: o, label: o })),
          },
          host: {
            type: 'cards',
            title: 'Dernière chance',
            text: `${culprit.name} doit répondre : ${c.question}`,
            items: options.map((o) => ({ text: o })),
          },
        });

        const escaped = escape[culprit.id] === c.answer;
        if (escaped) ctx.addPoints(culprit.id, POINTS.escape);
        await ctx.wait(7, {
          type: 'title',
          icon: escaped ? 'door' : 'lock',
          title: escaped ? `${culprit.name} s'échappe !` : `${culprit.name} est sous les verrous !`,
          text: `La bonne réponse était : ${c.answer}`,
        });
      }

      // 6) Les indices de chacun
      ctx.everyone({ type: 'wait', title: 'Affaire classée', text: 'Regardez qui savait quoi…', icon: 'search' });
      await ctx.wait(10, {
        type: 'cards',
        title: 'Les indices',
        text: c.crime,
        items: [
          ...witnesses.map((w) => ({ text: clueOf[w.id], author: w, small: true, highlight: clueOf[w.id] === c.secret })),
          { text: 'Aucun indice : coupable !', author: culprit, badge: 'Coupable', small: true },
        ],
      });

      if (r < roundCount - 1) await ctx.showScores({ title: 'Scores' });
    }
  },
};
