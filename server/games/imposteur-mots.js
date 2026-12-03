// ============================================================================
//  L'IMPOSTEUR DES MOTS
//  Mêmes règles que L'Imposteur Dessinateur, mais à la place d'un trait,
//  chacun donne UN mot en rapport avec le mot secret, à tour de rôle.
// ============================================================================
const { runImposteur } = require('./_imposteur');

module.exports = {
  id: 'imposteur-mots',
  name: 'L\'Imposteur des Mots',
  icon: 'megaphone',
  description: 'Un mot secret, un indice chacun à tour de rôle. L\'imposteur ne connaît pas le mot : à vous de le démasquer.',
  minPlayers: 3,
  maxPlayers: 10,
  duration: '12 min',
  color: '#ffe28a',

  run(ctx) {
    return runImposteur(ctx, {
      name: 'L\'Imposteur des Mots',
      icon: 'megaphone',
      isDrawing: false,
      turnTime: 30,
      rules: 'Tout le monde reçoit le même mot secret… sauf l\'imposteur (deux à partir de 5 joueurs). '
        + 'Chacun à son tour donne UN mot en rapport avec le mot secret. Démasquez l\'imposteur sans trop aider : '
        + 's\'il est pris, il peut encore gagner en devinant le mot !',
    });
  },
};
