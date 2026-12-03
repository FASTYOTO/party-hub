// ============================================================================
//  MODÈLE DE JEU : copier ce fichier (sans le "_" au début du nom) pour créer un jeu.
//  Le serveur charge automatiquement chaque fichier .js du dossier server/games/.
// ============================================================================
//
//  Un jeu = un objet avec quelques infos + une fonction async run(ctx).
//
//  ---------------------------------------------------------------------------
//  ctx : la boîte à outils
//  ---------------------------------------------------------------------------
//  ctx.players                 -> [{ id, name, color, avatar }]
//  ctx.playerById(id)          -> un joueur
//  ctx.ask({ view, host, time, players, doneText })
//                              -> attend les réponses des téléphones, renvoie { idJoueur: réponse }
//                                 view peut être une fonction (joueur) => vue (null = ne répond pas)
//  ctx.wait(secondes, vueHote) -> affiche une vue sur l'écran principal et attend
//                                 (l'hôte peut passer avec "Suivant")
//  ctx.host(vue) / ctx.player(id, vue) / ctx.everyone(vue)
//                              -> change un écran sans attendre
//  ctx.addPoints(id, n), ctx.ranking(), ctx.showScores({ title, seconds })
//  ctx.shuffle(tab), ctx.pick(tab), ctx.sample(tab, n)
//  ctx.state                   -> objet libre pour stocker ce que vous voulez
//
//  À la fin de run(), le classement final s'affiche tout seul.
//
//  ---------------------------------------------------------------------------
//  Vues TÉLÉPHONE (à utiliser dans ctx.ask / ctx.player)
//  ---------------------------------------------------------------------------
//  { type: 'wait',   title, text, icon }
//  Toutes les vues téléphone acceptent aussi : note, noteTitle, noteIcon, noteTone ('secret' | 'danger')
//  (encart mis en avant, ex. un indice secret) et hint (petite aide sous la question).
//  { type: 'text',   title, text, placeholder, maxLength, multiline }       -> réponse : "texte"
//  { type: 'choice', title, text, options: [{ value, label, image }] }       -> réponse : value choisie
//  { type: 'number', title, text, min, max, unit }                          -> réponse : nombre
//  { type: 'draw',   title, text, withText, textPlaceholder, textMaxLength } -> réponse : { image, text }
//
//  ---------------------------------------------------------------------------
//  Vues ÉCRAN PRINCIPAL (à utiliser dans ctx.ask({ host }) / ctx.wait / ctx.host)
//  ---------------------------------------------------------------------------
//  { type: 'title',    title, icon, text }   (icon = nom d'icône de public/js/icons.js)
//  { type: 'question', title, text }   (pendant un ctx.ask, la liste des joueurs
//                                       qui ont répondu s'affiche automatiquement)
//  { type: 'cards',    title, text, items: [{ text, image, author, badge, highlight }] }
//  { type: 'bars',     title, text, items: [{ label, value, author, highlight }] }
//  { type: 'scores',   title, scores }   (utilisé par ctx.showScores)
//
//  Un minuteur s'affiche automatiquement quand une durée est donnée.
// ============================================================================

module.exports = {
  id: 'mon-jeu',                 // identifiant unique (sans espaces)
  name: 'Mon Jeu',
  icon: 'star',                  // nom d'une icône de public/js/icons.js (jamais d'emoji)
  description: 'Une phrase qui donne envie de jouer.',
  minPlayers: 2,
  maxPlayers: 8,
  duration: '10 min',
  color: '#ff5d73',              // couleur de la carte dans le hub

  async run(ctx) {
    await ctx.wait(4, { type: 'title', title: 'Mon Jeu', text: 'Les règles en une phrase.' });

    const reponses = await ctx.ask({
      view: { type: 'text', title: 'Question', text: 'Votre plat préféré ?', maxLength: 40 },
      host: { type: 'question', title: 'Question', text: 'Votre plat préféré ?' },
      time: 45,
    });

    await ctx.wait(8, {
      type: 'cards',
      title: 'Vos réponses',
      items: Object.entries(reponses).map(([id, texte]) => ({ text: texte, author: ctx.playerById(id) })),
    });
  },
};
