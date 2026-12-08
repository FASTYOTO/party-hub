// Test de bout en bout : un écran principal + des joueurs robots jouent une partie complète.
// Usage : lancer le serveur (npm start), puis : node tests/smoke.js [idDuJeu] [nbJoueurs]
const { io } = require('socket.io-client');

const URL = process.env.URL || 'http://localhost:3000';
const GAME = process.argv[2];
if (!GAME) { console.error('Usage : node tests/smoke.js idDuJeu[,idDuJeu2] [nbJoueurs]'); process.exit(1); }
const COUNT = Number(process.argv[3]) || 3;
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const emit = (s, ev, data) => new Promise((res) => s.emit(ev, data, res));
const fail = (msg) => { console.error('ERREUR :', msg); process.exit(1); };
setTimeout(() => fail('délai dépassé'), 180000 * GAME.split(',').length);

(async () => {
  const host = io(URL);
  const views = new Set();
  const { code } = await emit(host, 'host:create', {});
  console.log('Salle', code);

  const bots = [];
  for (let i = 0; i < COUNT; i++) {
    const s = io(URL);
    const res = await emit(s, 'player:join', { code, name: `Robot${i + 1}` });
    if (!res.ok) fail(res.error);
    const answered = new Set();
    s.on('player:state', (st) => {
      const v = st.view;
      if (!v?.askId || answered.has(v.askId)) return;
      answered.add(v.askId);
      if (v.options?.length === 1 && v.options[0].value === 'pass' && Math.random() < 0.6) return; // le mimeur ne passe pas toujours
      const value = {
        text: `Réponse de Robot${i + 1}`,
        choice: v.options?.[Math.floor(Math.random() * (v.options?.length || 1))]?.value,
        number: (v.min ?? 0) + Math.floor(Math.random() * ((v.max ?? 10) - (v.min ?? 0) + 1)),
        draw: { image: PIXEL, text: 'Chef-d\'œuvre' },
        stroke: { points: [[0.2, 0.2], [0.5, 0.8], [0.8, 0.3]] },
        photo: { image: PIXEL },
        meme: { top: 'Quand le robot', bottom: `Robot${i + 1} a encore frappé` },
      }[v.type];
      setTimeout(() => s.emit('player:answer', { askId: v.askId, value }), 50 + Math.random() * 100);
    });
    bots.push(s);
  }

  host.on('host:state', (st) => {
    if (st.view) views.add(st.view.type);
    if (st.view?.title?.startsWith('Dépositions')) views.add('(dépositions)');
    // On accélère les écrans d'attente.
    if (st.phase === 'playing' && st.view?.skippable) setTimeout(() => host.emit('host:skip'), 100);
    if (st.phase === 'results' && st.results.gameId === queue[current]) {
      console.log('Vues affichées :', [...views].join(', '));
      console.log('Classement :', st.results.ranking.map((r) => `${r.name} ${r.score}`).join(' | '));
      console.log(`OK : ${queue[current]} terminé sans erreur`);
      views.clear();
      current += 1;
      if (current >= queue.length) process.exit(0);
      startGame();
    }
  });

  // Plusieurs jeux peuvent s'enchaîner dans la même salle : "jeu1,jeu2"
  const queue = GAME.split(',');
  let current = 0;
  async function startGame() {
    const start = await emit(host, 'host:start', { gameId: queue[current] });
    if (!start.ok) fail(start.error);
    console.log('Partie lancée :', queue[current]);
  }
  startGame();
})();
