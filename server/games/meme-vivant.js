// ============================================================================
//  MÈME VIVANT
//  Le twist : les images des mèmes, c'est VOUS. À chaque manche, un joueur
//  devient le modèle : il reçoit une situation absurde et doit prendre un
//  selfie en faisant la tête qui va avec. Tout le monde (lui compris)
//  transforme ensuite cette grimace en mème avec un texte en haut et en bas,
//  puis on vote pour le meilleur (pas le sien). Le modèle gagne aussi des
//  points pour chaque vote : une bonne grimace fait de bons mèmes !
// ============================================================================

const SITUATIONS = [
  'Vous venez de marcher pieds nus sur un Lego.',
  'Votre mère vient de lire votre historique de recherche.',
  'Le serveur apporte le plat de la table d\'à côté, et il a l\'air meilleur que le vôtre.',
  'Vous réalisez que le micro était allumé pendant toute la réunion.',
  'On vous annonce que la pizza contient de l\'ananas.',
  'Vous avez dit « toi aussi » au serveur qui vous souhaitait bon appétit.',
  'Vous voyez votre ex arriver au bras de votre sosie.',
  'Le prof annonce une interro surprise.',
  'Vous goûtez le café… c\'était du sel à la place du sucre.',
  'Vous êtes très fier de vous, sans raison valable.',
  'Votre téléphone affiche 1 % de batterie et le chargeur est à l\'autre bout de la pièce.',
  'Vous faites semblant d\'avoir compris la blague.',
  'Quelqu\'un dit « on peut parler ? » sans rien ajouter.',
  'Vous venez de gagner au loto… et vous cachez votre joie à vos collègues.',
  'Vous sentez une odeur suspecte dans l\'ascenseur.',
  'Le GPS dit « faites demi-tour » pour la cinquième fois.',
  'Vous jugez silencieusement la décoration chez quelqu\'un.',
  'C\'est lundi matin et le réveil sonne.',
  'Vous êtes un génie du mal qui vient de terminer son plan.',
  'Vous regardez le dernier morceau de gâteau que quelqu\'un d\'autre va prendre.',
];

const SELFIE_TIME = 60;
const CAPTION_TIME = 75;
const VOTE_TIME = 35;
const POINTS = { vote: 100, winner: 200, modelPerVote: 40 };

module.exports = {
  id: 'meme-vivant',
  name: 'Mème Vivant',
  icon: 'sparkles',
  description: 'Un joueur prend un selfie grimace, tout le monde en fait un mème, et on vote pour le meilleur.',
  minPlayers: 3,
  maxPlayers: 10,
  duration: '15 min',
  color: '#c97b9b',

  async run(ctx) {
    const order = ctx.shuffle(ctx.players);
    const rounds = order.slice(0, Math.min(order.length, 5));
    const situations = ctx.sample(SITUATIONS, rounds.length);

    await ctx.wait(9, {
      type: 'title',
      icon: 'sparkles',
      title: 'Mème Vivant',
      text: 'À chaque manche, un modèle prend un selfie en grimaçant. Tout le monde en fait un mème, puis on vote pour le plus drôle. Le modèle marque aussi pour chaque vote !',
    });

    for (let r = 0; r < rounds.length; r++) {
      const model = ctx.playerById(rounds[r].id);
      if (!model) continue;
      const roundTitle = `Manche ${r + 1} / ${rounds.length}`;
      const situation = situations[r];

      // 1) Le selfie du modèle
      ctx.everyone((p) => (p.id === model.id ? null : { type: 'wait', icon: 'eye', title: `${model.name} prend la pose`, text: 'Ne regardez pas trop, la surprise est meilleure !' }));
      let image = null;
      const shot = await ctx.ask({
        players: [model],
        time: SELFIE_TIME,
        view: {
          type: 'photo',
          title: 'Vous êtes le modèle !',
          text: 'Prenez un selfie en faisant la tête qui correspond à cette situation :',
          note: situation, noteTitle: 'Situation', noteIcon: 'sparkles', noteTone: 'secret',
        },
        host: { type: 'title', icon: 'eye', title: `${roundTitle} · ${model.name} prend la pose`, text: 'Le modèle fait sa plus belle grimace pour une situation secrète…' },
        doneText: 'Superbe. Place aux mèmes !',
      });
      image = shot[model.id]?.image || null;

      // Pas de photo (refus de la caméra, temps écoulé) : le modèle se dessine.
      if (!image && ctx.playerById(model.id)) {
        const drawn = await ctx.ask({
          players: [model],
          time: 60,
          view: { type: 'draw', title: 'Pas de photo ? Dessinez-vous !', text: 'Dessinez votre tête dans cette situation :', note: situation, noteTitle: 'Situation', noteIcon: 'sparkles', noteTone: 'secret' },
          host: { type: 'title', icon: 'pencil', title: `${roundTitle} · ${model.name} se dessine`, text: 'Pas de selfie cette fois : un autoportrait fera l\'affaire.' },
          doneText: 'Place aux mèmes !',
        });
        image = drawn[model.id]?.image || null;
      }
      if (!image) continue;

      // 2) Tout le monde écrit son mème
      const captions = await ctx.ask({
        time: CAPTION_TIME,
        view: {
          type: 'meme',
          title: 'Faites-en un mème !',
          text: `Voici ${model.name}. Ajoutez un texte en haut et/ou en bas.`,
          image,
          maxLength: 70,
          remember: false,
        },
        host: { type: 'cards', title: `${roundTitle} · Faites-en un mème !`, text: 'Écrivez votre légende sur votre téléphone.', items: [{ meme: { image, top: '', bottom: '' }, author: model }] },
        doneText: 'Mème envoyé !',
      });
      const memes = Object.entries(captions)
        .map(([id, m]) => ({ id, author: ctx.playerById(id), meme: { image, top: m.top, bottom: m.bottom } }))
        .filter((m) => m.author);
      if (!memes.length) continue;

      // 3) Vote
      const voters = ctx.players.filter((p) => memes.some((m) => m.id !== p.id));
      const votes = memes.length < 2 ? {} : await ctx.ask({
        players: voters,
        time: VOTE_TIME,
        view: (p) => ({
          type: 'choice',
          title: 'Votez pour le meilleur mème',
          text: 'Vous ne pouvez pas voter pour le vôtre.',
          options: ctx.shuffle(memes.filter((m) => m.id !== p.id)).map((m) => ({ value: m.id, label: '', meme: m.meme })),
        }),
        host: { type: 'cards', title: `${roundTitle} · Votez !`, text: 'Choisissez le mème le plus drôle sur votre téléphone.', items: ctx.shuffle(memes).map((m) => ({ meme: m.meme })) },
        doneText: 'Vote enregistré !',
      });

      // 4) Résultats
      const count = Object.fromEntries(memes.map((m) => [m.id, 0]));
      for (const v of Object.values(votes)) if (v in count) count[v] += 1;
      const best = Math.max(...Object.values(count));
      let totalVotes = 0;
      for (const m of memes) {
        const n = count[m.id];
        totalVotes += n;
        ctx.addPoints(m.id, n * POINTS.vote + (n > 0 && n === best ? POINTS.winner : 0));
      }
      ctx.addPoints(model.id, totalVotes * POINTS.modelPerVote);

      const ranked = [...memes].sort((a, b) => count[b.id] - count[a.id]);
      ctx.everyone({ type: 'wait', icon: 'trophy', title: 'Résultats', text: 'Regardez l\'écran !' });
      await ctx.wait(12, {
        type: 'cards',
        title: `${roundTitle} · Résultats`,
        text: `Situation de ${model.name} : ${situation}`,
        items: ranked.map((m) => ({
          meme: m.meme,
          author: m.author,
          badge: `${count[m.id]} vote${count[m.id] > 1 ? 's' : ''}`,
          highlight: best > 0 && count[m.id] === best,
        })),
      });

      if (r + 1 < rounds.length) await ctx.showScores({ title: 'Classement provisoire', seconds: 6 });
    }
  },
};
