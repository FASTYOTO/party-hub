// ============================================================================
//  LE PROCÈS
//  Un accusé, un avocat, un procureur et un jury. Les pièces à conviction sont
//  de vraies réponses écrites par les joueurs pendant la soirée (dans tous les
//  jeux), sorties de leur contexte. Le procureur accuse, l'avocat défend,
//  l'accusé a le dernier mot, puis le jury rend son verdict.
// ============================================================================

// Questions innocentes dont les réponses deviendront des "preuves" accablantes.
const DEPOSITIONS = [
  'Qu\'avez-vous mangé hier soir ?',
  'Que faites-vous quand personne ne vous regarde ?',
  'Quel est votre talent caché ?',
  'Qu\'y a-t-il au fond de votre frigo ?',
  'De quoi êtes-vous le plus fier ?',
  'Que diriez-vous à un pingouin ?',
  'Que faites-vous le dimanche matin ?',
  'Quelle est la chose la plus folle que vous ayez faite cette année ?',
  'Qu\'y a-t-il dans votre poche en ce moment ?',
  'Quelle est votre technique de séduction ?',
  'Quelle est votre phrase fétiche ?',
  'Quel est le dernier objet que vous avez cassé ?',
  'Que chantez-vous sous la douche ?',
  'Que feriez-vous avec un million d\'euros ?',
  'Quel est votre plat préféré ?',
  'Quel serait le titre de votre autobiographie ?',
];

// "On reproche à X d'..."
const CHARGES = [
  'avoir volé le dernier croissant de la boulangerie',
  'avoir appris des gros mots au perroquet du voisin',
  'avoir remplacé l\'eau de la piscine par de la limonade',
  'avoir organisé une fête sans inviter personne',
  'avoir vendu la tour Eiffel sur Internet',
  'avoir mis de l\'ananas sur une pizza dans un restaurant italien',
  'avoir envoyé 400 messages vocaux à sa grand-mère en une seule nuit',
  'avoir enseigné le karaté à un pigeon',
  'avoir remplacé tous les panneaux STOP par des panneaux SOURIEZ',
  'avoir mangé le gâteau d\'anniversaire avant la fête',
  'avoir dressé une armée de hamsters',
  'avoir échangé les chaussures de tout le bureau',
  'avoir caché la télécommande pendant trois ans',
  'avoir spoilé la fin d\'une série à tout un train',
];

const SENTENCES = [
  'faire la vaisselle de tout le monde pendant un mois',
  'chanter l\'hymne national à chaque repas',
  'porter des chaussettes dépareillées jusqu\'à Noël',
  'écrire une lettre d\'excuses au pigeon du quartier',
  'répondre uniquement en alexandrins pendant une semaine',
  'animer le prochain karaoké de la famille',
];

const POINTS = { winSide: 500, accusedFreed: 300, juryMajority: 100 };
const TIMES = { intro: 12, deposition: 40, charge: 8, evidence: 8, speeches: 90, speech: 12, lastWord: 9, verdict: 25 };
const MIN_EVIDENCE = 3;

module.exports = {
  id: 'le-proces',
  name: 'Le Procès',
  icon: 'gavel',
  description: 'Vos propres réponses de la soirée deviennent des preuves. Accusez, défendez, jugez.',
  minPlayers: 4,
  maxPlayers: 10,
  duration: '20 min',
  color: '#c9a7ff',

  async run(ctx) {
    ctx.everyone({ type: 'wait', title: 'Le Procès', text: 'Lisez les règles sur l\'écran principal.', icon: 'gavel' });
    await ctx.wait(TIMES.intro, {
      type: 'title',
      icon: 'gavel',
      title: 'Le Procès',
      text: 'La cour est réunie. Les pièces à conviction ? Vos propres réponses de la soirée, sorties de leur contexte. '
        + 'Le procureur accuse, l\'avocat défend, l\'accusé a le dernier mot, et le jury décide.',
    });

    const order = ctx.shuffle(ctx.players);
    const trialCount = Math.min(order.length, 3);

    // 1) Dépositions : s'il n'y a pas encore assez de réponses dans la soirée, on en récolte.
    const missing = trialCount * MIN_EVIDENCE - ctx.archive.length;
    const depositionRounds = missing > 0 ? Math.min(3, Math.max(2, Math.ceil(missing / ctx.players.length))) : 0;
    if (depositionRounds) {
      const questions = ctx.shuffle(DEPOSITIONS);
      for (let round = 0; round < depositionRounds; round++) {
        await ctx.ask({
          time: TIMES.deposition,
          view: (p) => {
            const i = ctx.players.findIndex((x) => x.id === p.id);
            return {
              type: 'text',
              maxLength: 80,
              title: `Déposition ${round + 1} / ${depositionRounds}`,
              text: questions[(i * depositionRounds + round) % questions.length],
              placeholder: 'Votre réponse…',
              hint: 'Répondez honnêtement. Tout ce que vous direz pourra être retenu contre vous.',
            };
          },
          host: { type: 'question', title: `Dépositions · ${round + 1} / ${depositionRounds}`, text: 'Tout ce que vous direz pourra être retenu contre vous…' },
          doneText: 'Déposition enregistrée.',
        });
      }
    }

    const charges = ctx.sample(CHARGES, trialCount);
    const used = new Set(); // une même preuve ne sert qu'une fois

    for (let t = 0; t < trialCount; t++) {
      const n = order.length;
      const accused = ctx.playerById(order[t % n].id);
      const lawyer = ctx.playerById(order[(t + 1) % n].id);
      const prosecutor = ctx.playerById(order[(t + 2) % n].id);
      if (!accused || !lawyer || !prosecutor) continue;
      const roleIds = new Set([accused.id, lawyer.id, prosecutor.id]);
      const jury = ctx.players.filter((p) => !roleIds.has(p.id));
      const charge = `On reproche à ${accused.name} d'${charges[t]}.`;
      const trialTitle = `Audience ${t + 1} / ${trialCount}`;

      // 2) Pièces à conviction : en priorité les propres mots de l'accusé, puis ceux des autres.
      const pool = ctx.archive.filter((a) => !used.has(a));
      const own = ctx.shuffle(pool.filter((a) => a.author === accused.id)).slice(0, 2);
      const others = ctx.shuffle(pool.filter((a) => a.author !== accused.id));
      const evidence = [...own, ...others].slice(0, MIN_EVIDENCE);
      evidence.forEach((e) => used.add(e));
      const evidenceText = evidence.map((e, i) => `${i + 1}. « ${e.text} » (${ctx.playerById(e.author)?.name || '?'})`).join('\n');

      // 3) Ouverture de l'audience
      ctx.everyone((p) => {
        if (p.id === accused.id) return { type: 'wait', icon: 'user', title: 'Vous êtes l\'accusé', text: charge };
        if (p.id === lawyer.id) return { type: 'wait', icon: 'shield', title: 'Vous êtes l\'avocat', text: `Défendez ${accused.name} !` };
        if (p.id === prosecutor.id) return { type: 'wait', icon: 'scroll', title: 'Vous êtes le procureur', text: `Faites condamner ${accused.name} !` };
        return { type: 'wait', icon: 'scale', title: 'Vous êtes juré', text: 'Écoutez attentivement : vous rendrez le verdict.' };
      });
      await ctx.wait(TIMES.charge, { type: 'title', icon: 'gavel', title: charge, text: `${trialTitle} · Avocat : ${lawyer.name} · Procureur : ${prosecutor.name}` });

      // 4) Préparation des plaidoiries (pièces à conviction affichées à l'écran)
      const speeches = await ctx.ask({
        time: TIMES.speeches,
        view: (p) => {
          const base = { type: 'text', multiline: true, remember: false, note: evidenceText, noteTitle: 'Pièces à conviction', noteIcon: 'search' };
          if (p.id === prosecutor.id) {
            return { ...base, maxLength: 160, title: 'Réquisitoire', text: charge, placeholder: 'Mesdames et messieurs les jurés…', hint: 'Servez-vous des preuves pour démontrer la culpabilité.' };
          }
          if (p.id === lawyer.id) {
            return { ...base, maxLength: 160, title: 'Plaidoirie', text: charge, placeholder: 'Mon client est innocent…', hint: 'Expliquez ces preuves et défendez votre client.' };
          }
          if (p.id === accused.id) {
            return { ...base, maxLength: 100, title: 'Votre dernier mot', text: charge, placeholder: 'Je n\'ai rien à me reprocher…', hint: 'Une phrase pour convaincre le jury.' };
          }
          return null;
        },
        host: {
          type: 'cards',
          title: 'Pièces à conviction',
          text: charge,
          items: evidence.map((e, i) => ({ text: `« ${e.text} »`, author: ctx.playerById(e.author), badge: `Pièce n°${i + 1}`, small: true })),
        },
        doneText: 'Prêt pour l\'audience.',
      });

      // 5) L'audience
      ctx.everyone({ type: 'wait', icon: 'scale', title: 'L\'audience commence', text: 'Regardez l\'écran.' });
      await ctx.wait(TIMES.speech, {
        type: 'speech', icon: 'scroll', title: 'Le réquisitoire du procureur', speaker: prosecutor,
        text: speeches[prosecutor.id] || 'Le procureur reste sans voix… mais son regard en dit long.',
      });
      await ctx.wait(TIMES.speech, {
        type: 'speech', icon: 'shield', title: 'La plaidoirie de l\'avocat', speaker: lawyer,
        text: speeches[lawyer.id] || 'L\'avocat hausse les épaules. Défense audacieuse.',
      });
      await ctx.wait(TIMES.lastWord, {
        type: 'speech', icon: 'user', title: 'Le dernier mot de l\'accusé', speaker: accused,
        text: speeches[accused.id] || '…',
      });

      // 6) Délibération du jury
      const verdicts = await ctx.ask({
        time: TIMES.verdict,
        players: jury,
        view: {
          type: 'choice', title: 'Délibération', text: charge,
          options: [{ value: 'guilty', label: 'Coupable' }, { value: 'innocent', label: 'Non coupable' }],
        },
        host: { type: 'question', title: 'Délibération du jury', text: charge },
        doneText: 'Votre verdict est scellé.',
      });
      ctx.everyone((p) => (jury.some((j) => j.id === p.id) ? { type: 'wait', icon: 'gavel', title: 'Verdict', text: 'Regardez l\'écran.' } : null));

      const guiltyVotes = Object.values(verdicts).filter((v) => v === 'guilty').length;
      const innocentVotes = Object.values(verdicts).filter((v) => v === 'innocent').length;
      const guilty = guiltyVotes > innocentVotes; // en cas d'égalité, le doute profite à l'accusé
      const majority = guilty ? 'guilty' : innocentVotes > guiltyVotes ? 'innocent' : null;

      if (guilty) ctx.addPoints(prosecutor.id, POINTS.winSide);
      else {
        ctx.addPoints(lawyer.id, POINTS.winSide);
        ctx.addPoints(accused.id, POINTS.accusedFreed);
      }
      for (const j of jury) if (majority && verdicts[j.id] === majority) ctx.addPoints(j.id, POINTS.juryMajority);

      ctx.everyone((p) => {
        if (p.id === accused.id) return { type: 'wait', icon: guilty ? 'lock' : 'door', title: guilty ? 'Coupable…' : 'Libre !', text: guilty ? 'La cour a tranché.' : 'Le jury vous a cru.' };
        return { type: 'wait', icon: 'gavel', title: guilty ? 'Coupable !' : 'Non coupable !', text: 'Regardez l\'écran.' };
      });
      await ctx.wait(9, {
        type: 'title',
        icon: guilty ? 'lock' : 'door',
        title: guilty ? `Verdict : ${accused.name} est coupable !` : `Verdict : ${accused.name} est libre !`,
        text: (jury.length ? `${guiltyVotes} voix pour « coupable », ${innocentVotes} pour « non coupable ». ` : '')
          + (guilty ? `Peine : ${ctx.pick(SENTENCES)}.` : 'Le doute profite à l\'accusé.'),
      });

      // 7) Le vrai contexte des preuves
      await ctx.wait(10, {
        type: 'cards',
        title: 'Le vrai contexte des preuves',
        text: 'Ces phrases avaient été écrites pour…',
        items: evidence.map((e) => ({ text: `« ${e.text} »`, caption: `Réponse à : ${e.prompt}`, author: ctx.playerById(e.author), small: true })),
      });

      if (t < trialCount - 1) await ctx.showScores({ title: 'Scores' });
    }
  },
};
