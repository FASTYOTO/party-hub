// ============================================================================
//  Moteur commun des jeux d'enquête (fichier ignoré par le chargeur car il
//  commence par "_") : Trouve la Règle, Trouve la Note.
//
//  Chaque manche : un secret (une règle, une note) connu de tous sauf des
//  chercheurs. Pendant l'enquête, les chercheurs pilotent la partie depuis
//  leur téléphone : ils lancent des activités (question sur un thème, dessin,
//  débat, défi…) pour faire parler les autres, puis tentent leur chance.
//  Tout est automatique : pas de juge, le serveur vérifie les réponses.
// ============================================================================

// Durée de l'enquête (secondes). Réglable pour les tests : ENQUETE_DUREE=20
const INVESTIGATION = Number(process.env.ENQUETE_DUREE) || 300;

/**
 * @param {object} ctx  boîte à outils du moteur
 * @param {object} mode
 *   name, icon, rules           présentation
 *   rounds                      nombre de manches
 *   seekerCount(n)              nombre de chercheurs selon le nombre de joueurs
 *   newSecret(ctx)              tire le secret de la manche
 *   knowerNote(secret)          encart affiché aux joueurs qui savent
 *   activities                  { id: { label, run(ctx, game) } }
 *   guess                       { label, run(ctx, game, seeker) -> 'found' | 'continue' }
 *   isOver(game)                l'enquête est-elle terminée ?
 *   onTimeout(game)             quand le temps est écoulé
 *   reveal(game)                révélation et points
 *   status(game)                ligne d'état affichée à l'écran
 */
async function runEnquete(ctx, mode) {
  ctx.everyone({ type: 'wait', title: mode.name, text: 'Lisez les règles sur l\'écran principal.', icon: mode.icon });
  await ctx.wait(14, { type: 'title', icon: mode.icon, title: mode.name, text: mode.rules });

  // Chacun cherche à son tour : on fait tourner les chercheurs d'une manche à l'autre.
  const rotation = ctx.shuffle(ctx.players);
  let cursor = 0;

  for (let r = 0; r < mode.rounds; r++) {
    const players = ctx.players;
    if (players.length < 3) break;
    const count = Math.min(mode.seekerCount(players.length), players.length - 1);
    const seekers = [];
    while (seekers.length < count) {
      const p = rotation[cursor % rotation.length];
      cursor += 1;
      const live = ctx.playerById(p.id);
      if (live && !seekers.some((s) => s.id === live.id)) seekers.push(live);
      if (cursor > rotation.length * 3) break;
    }
    const knowers = players.filter((p) => !seekers.some((s) => s.id === p.id));
    const roundTitle = `Manche ${r + 1} / ${mode.rounds}`;
    const game = {
      ctx, mode, roundTitle, seekers, knowers,
      secret: mode.newSecret(ctx),
      deadline: Date.now() + INVESTIGATION * 1000,
      log: [],                 // activités jouées (affichées à l'écran)
      state: {},               // espace libre pour le mode
      isSeeker: (p) => seekers.some((s) => s.id === p.id),
    };
    game.secondsLeft = () => Math.max(0, Math.round((game.deadline - Date.now()) / 1000));
    game.knowersIdle = (except = []) => ctx.everyone((p) => (game.isSeeker(p) || except.includes(p.id) ? null : {
      type: 'wait', icon: mode.icon, title: 'Enquête en cours', text: mode.knowerHint, ...mode.knowerNote(game.secret),
    }));
    game.seekersWait = (text, except = []) => ctx.everyone((p) => (!game.isSeeker(p) || except.includes(p.id) ? null : {
      type: 'wait', icon: 'search', title: 'Activité en cours', text,
    }));
    const seekerNames = seekers.map((s) => s.name).join(' et ');

    // 1) Annonce des rôles
    ctx.everyone((p) => (game.isSeeker(p)
      ? { type: 'wait', icon: 'search', title: 'Vous êtes chercheur', text: 'Vous ne connaissez pas le secret. Regardez l\'écran.', note: mode.seekerBrief, noteTitle: 'Votre mission', noteIcon: 'search', noteTone: 'danger' }
      : { type: 'wait', icon: mode.icon, title: 'Vous connaissez le secret', text: mode.knowerHint, ...mode.knowerNote(game.secret) }));
    await ctx.wait(10, {
      type: 'title',
      icon: 'search',
      title: `${roundTitle} · ${seekers.length > 1 ? 'Les chercheurs' : 'Le chercheur'} : ${seekerNames}`,
      text: `${seekers.length > 1 ? 'Ils ne connaissent' : 'Il ne connaît'} pas le secret. Les autres, regardez votre téléphone… discrètement !`,
    });

    // 2) L'enquête : les chercheurs choisissent ce qui se passe
    while (!mode.isOver(game) && game.secondsLeft() > 2) {
      const active = mode.activeSeekers ? mode.activeSeekers(game) : seekers;
      if (!active.length) break;
      game.knowersIdle();
      // Chercheurs qui ont déjà répondu : ils attendent la fin de la manche.
      ctx.everyone((p) => (game.isSeeker(p) && !active.some((a) => a.id === p.id)
        ? { type: 'wait', icon: 'checkCircle', title: 'Réponse enregistrée', text: 'Suivez l\'enquête sur l\'écran principal.' }
        : null));
      const menu = [
        ...Object.entries(mode.activities).map(([id, a]) => ({ value: id, label: a.label })),
        { value: 'guess', label: mode.guess.label },
      ];
      const res = await ctx.ask({
        players: active,
        first: true,
        time: game.secondsLeft(),
        view: {
          type: 'choice',
          title: `${roundTitle} · Enquête`,
          text: mode.menuText || 'Que voulez-vous faire ?',
          hint: mode.status(game),
          options: menu,
        },
        host: {
          type: 'title',
          icon: 'search',
          title: 'Enquête en cours',
          text: `${mode.investigationText ? mode.investigationText(game) : `${seekerNames} ${seekers.length > 1 ? 'choisissent' : 'choisit'} la prochaine activité.`}\n${mode.status(game)}`,
        },
        doneText: 'C\'est parti !',
      });
      const entry = Object.entries(res)[0];
      if (!entry) break; // temps écoulé (ou l'écran principal a passé l'étape)
      const seeker = ctx.playerById(entry[0]);
      const action = entry[1];
      if (!seeker) continue;
      game.seekersWait(action === 'guess' ? `${seeker.name} a buzzé !` : `${seeker.name} a lancé une activité.`, [seeker.id]);
      if (action === 'guess') {
        const outcome = await mode.guess.run(ctx, game, seeker);
        if (outcome === 'found') break;
      } else {
        await mode.activities[action].run(ctx, game, seeker);
      }
    }

    if (!mode.isOver(game) && mode.onTimeout) await mode.onTimeout(ctx, game);

    // 3) Révélation
    await mode.reveal(ctx, game);
    if (r < mode.rounds - 1) await ctx.showScores({ title: 'Scores' });
  }
}

// ---------------------------------------------------------------------------
// Briques d'activités réutilisables

/** Le chercheur choisit un joueur qui connaît le secret. */
async function pickKnower(ctx, game, seeker, title) {
  const res = await ctx.ask({
    players: [seeker],
    time: 20,
    view: { type: 'choice', title, text: 'À qui ?', options: game.knowers.map((k) => ({ value: k.id, label: k.name })) },
    host: { type: 'title', icon: 'search', title: 'Enquête en cours', text: `${seeker.name} choisit un joueur…` },
  });
  return ctx.playerById(res[seeker.id]) || ctx.pick(game.knowers);
}

/** Le chercheur choisit un élément dans une liste (thème…). */
async function pickOption(ctx, game, seeker, title, text, options) {
  const res = await ctx.ask({
    players: [seeker],
    time: 20,
    view: { type: 'choice', title, text, options: options.map((o) => ({ value: o, label: o })) },
    host: { type: 'title', icon: 'search', title: 'Enquête en cours', text: `${seeker.name} choisit…` },
  });
  return res[seeker.id] || ctx.pick(options);
}

/**
 * Une scène jouée à voix haute : l'écran principal l'affiche, le chercheur
 * passe à la suite quand il veut (ou à la fin du temps).
 */
async function liveScene(ctx, game, seeker, { host, seconds = 45, knowerView }) {
  if (knowerView) ctx.everyone((p) => (game.isSeeker(p) ? null : knowerView(p)));
  await ctx.ask({
    players: game.seekers.filter((s) => ctx.playerById(s.id)),
    first: true,
    time: seconds,
    view: { type: 'choice', title: 'Écoutez bien…', text: 'Observez les réponses, puis revenez au menu.', options: [{ value: 'next', label: 'Retour au menu' }] },
    host,
  });
}

/** Un joueur qui sait dessine ; le dessin s'affiche, puis il l'explique à voix haute. */
async function drawingScene(ctx, game, seeker, { drawer, prompt, publicPrompt, extraNote }) {
  game.knowersIdle([drawer.id]);
  game.seekersWait(`${drawer.name} dessine…`);
  const res = await ctx.ask({
    players: [drawer],
    time: 50,
    view: { type: 'draw', title: 'À vous de dessiner', text: prompt, ...(extraNote || {}) },
    host: { type: 'title', icon: 'palette', title: `${drawer.name} dessine…`, text: publicPrompt },
  });
  const drawing = res[drawer.id];
  game.log.push(`Dessin de ${drawer.name}`);
  if (!drawing) return;
  await liveScene(ctx, game, seeker, {
    seconds: 40,
    host: {
      type: 'cards',
      title: publicPrompt,
      text: `${drawer.name}, explique ton dessin à voix haute !`,
      items: [{ image: drawing.image, author: drawer }],
    },
  });
}

module.exports = { runEnquete, pickKnower, pickOption, liveScene, drawingScene };
