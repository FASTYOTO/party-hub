// Ajoute un joueur robot dans une salle existante (pratique pour tester seul).
// Usage : node tests/bot.js CODE [Pseudo]
const { io } = require('socket.io-client');

const URL = process.env.URL || 'http://localhost:3000';
const code = process.argv[2];
const name = process.argv[3] || 'Robot';
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
if (!code) { console.error('Usage : node tests/bot.js CODE [Pseudo]'); process.exit(1); }

const s = io(URL);
const answered = new Set();
s.emit('player:join', { code, name }, (res) => console.log(res.ok ? `Robot ${name} a rejoint ${code}` : `ERREUR : ${res.error}`));
s.on('player:state', (st) => {
  const v = st.view;
  if (!v?.askId || answered.has(v.askId)) return;
  answered.add(v.askId);
  if (v.options?.length === 1 && v.options[0].value === 'pass') return; // le robot mime jusqu'au bout
  const value = {
    text: ['Une réponse de robot', 'Bip boup', 'Erreur 404 : humour introuvable'][Math.floor(Math.random() * 3)],
    choice: v.options?.[Math.floor(Math.random() * (v.options?.length || 1))]?.value,
    number: v.min ?? 0,
    draw: { image: PIXEL, text: 'Art moderne' },
    stroke: { points: Array.from({ length: 12 }, (_, k) => [0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6]) },
    photo: { image: PIXEL },
    meme: { top: 'Moi lundi matin', bottom: 'Bip boup' },
  }[v.type];
  setTimeout(() => s.emit('player:answer', { askId: v.askId, value }), 1500 + Math.random() * 2000);
});
