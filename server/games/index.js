// Registre des jeux : charge automatiquement chaque fichier .js de ce dossier
// (sauf index.js et les fichiers commençant par "_").
// Pour ajouter un jeu : créer un fichier ici (voir _modele.js) et relancer le serveur.
const fs = require('fs');
const path = require('path');

const REQUIRED = ['id', 'name', 'run'];
const registry = new Map();

for (const file of fs.readdirSync(__dirname).sort()) {
  if (!file.endsWith('.js') || file === 'index.js' || file.startsWith('_')) continue;
  try {
    const game = require(path.join(__dirname, file));
    const missing = REQUIRED.filter((k) => !game[k]);
    if (missing.length) {
      console.warn(`${file} ignoré : champ(s) manquant(s) ${missing.join(', ')}`);
      continue;
    }
    if (registry.has(game.id)) {
      console.warn(`${file} ignoré : l'id "${game.id}" existe déjà`);
      continue;
    }
    registry.set(game.id, {
      icon: 'sparkles',
      description: '',
      minPlayers: 1,
      maxPlayers: 8,
      duration: '',
      color: '#8c72f0',
      ...game,
    });
  } catch (err) {
    console.error(`Impossible de charger ${file} :`, err);
  }
}

module.exports = {
  get: (id) => registry.get(id),
  // Version "publique" envoyée aux navigateurs (sans la logique du jeu).
  list: () =>
    [...registry.values()].map(({ id, name, icon, description, minPlayers, maxPlayers, duration, color }) => ({
      id, name, icon, description, minPlayers, maxPlayers, duration, color,
    })),
};
