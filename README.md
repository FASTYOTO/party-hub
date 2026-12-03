# Party Hub

Hub de jeux de soirée **100 % web** : un écran principal (TV / PC) affiche la partie, et chaque joueur utilise le navigateur de son téléphone comme manette. Il n'y a rien à installer pour les joueurs.

## Lancer

```powershell
npm install
npm start
```

- Écran principal : <http://localhost:3000/host>
- Téléphones : l'adresse `http://192.168.x.x:3000` affichée sur l'écran principal (ou scanner le QR code). Le téléphone doit être sur le même Wi-Fi.

## Connexion Google (Firebase)

- Projet Firebase : `partyhub-soiree-4821` (application web « Party Hub Web »).
- La connexion est facultative : on peut toujours jouer en invité.
- Les joueurs connectés apparaissent avec leur photo de profil. Le serveur vérifie chaque jeton (`server/auth.js`).
- Pour que la connexion fonctionne depuis les téléphones, ajoutez l'adresse du PC (ex. `192.168.0.43`) dans **Firebase Console → Authentication → Paramètres → Domaines autorisés**. `localhost` est autorisé par défaut.

## Ajouter un jeu

1. Copier `server/games/_modele.js` vers `server/games/mon-jeu.js`.
2. Remplir les infos (`id`, `name`, `icon`…) et écrire `run(ctx)`. Le modèle documente toutes les vues disponibles.
3. Relancer le serveur : le jeu apparaît automatiquement dans le hub.

Règles de style : aucune emoji (utiliser les icônes de `public/js/icons.js`, en ajouter si besoin), et respecter la direction artistique « forêt de nuit lumineuse » définie dans `public/css/style.css`.

## Tester sans amis

```powershell
node tests/smoke.js
```

```powershell
node tests/bot.js CODE Pseudo
```

`smoke.js` joue une partie complète avec des robots. `bot.js` ajoute un joueur robot dans une salle ouverte.

## Structure

| Dossier | Rôle |
| --- | --- |
| `server/rooms.js` | Salles, codes, joueurs, reconnexions |
| `server/engine.js` | Boîte à outils `ctx` utilisée par les jeux |
| `server/games/` | Un fichier par jeu (chargé automatiquement) |
| `public/host.html` | Écran principal |
| `public/index.html` | Manette téléphone |
| `public/js/icons.js` | Icônes SVG |
| `public/js/ambiance.js` | Lueurs et braises animées en fond |
