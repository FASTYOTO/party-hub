// ============================================================================
//  L'IMPOSTEUR DESSINATEUR
//  Tout le monde connaît le mot secret, sauf l'imposteur (deux à partir de
//  5 joueurs). Chacun à son tour ajoute UN seul trait au dessin commun, deux
//  tours de table, puis on vote pour démasquer celui qui dessinait au hasard.
// ============================================================================
const { runImposteur } = require('./_imposteur');

module.exports = {
  id: 'imposteur-dessin',
  name: 'L\'Imposteur Dessinateur',
  icon: 'pencil',
  description: 'Un mot secret, un dessin à plusieurs, un trait chacun. L\'imposteur ne connaît pas le mot : à vous de le démasquer.',
  minPlayers: 3,
  maxPlayers: 10,
  duration: '15 min',
  color: '#7cf0c9',

  run(ctx) {
    return runImposteur(ctx, {
      name: 'L\'Imposteur Dessinateur',
      icon: 'pencil',
      isDrawing: true,
      turnTime: 25,
      rules: 'Tout le monde reçoit le même mot secret… sauf l\'imposteur (deux à partir de 5 joueurs). '
        + 'Chacun à son tour ajoute UN seul trait au dessin commun. Démasquez l\'imposteur sans trop aider : '
        + 's\'il est pris, il peut encore gagner en devinant le mot !',
    });
  },
};
