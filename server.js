// Point d'entrée : serveur web + temps réel (Socket.IO).
// - "/"      : page manette (téléphones)
// - "/host"  : écran principal (TV / PC)
const path = require('path');
const os = require('os');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { RoomManager } = require('./server/rooms');
const games = require('./server/games');

const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/host', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'host.html')));

const server = http.createServer(app);
// Les dessins sont envoyés en images base64 : on autorise des messages un peu plus gros.
const io = new Server(server, { maxHttpBufferSize: 4e6 });

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  // Les adresses Wi-Fi / box classiques d'abord (192.168.x, 10.x, 172.16-31.x), puis les VPN.
  const rank = (ip) => (ip.startsWith('192.168.') ? 0 : /^(10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) ? 1 : 2);
  return out.sort((a, b) => rank(a) - rank(b));
}

const rooms = new RoomManager(io, games);
// En ligne (Render, etc.), l'adresse publique remplace les adresses du réseau local.
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
rooms.joinUrls = () => (PUBLIC_URL ? [PUBLIC_URL] : lanAddresses().map((ip) => `http://${ip}:${PORT}`));
rooms.attach();

server.listen(PORT, () => {
  console.log('\nParty Hub lancé');
  console.log(`   Écran principal : http://localhost:${PORT}/host`);
  for (const url of rooms.joinUrls()) console.log(`   Téléphones      : ${url}`);
  console.log(`   Jeux chargés    : ${games.list().map((g) => g.name).join(', ') || 'aucun'}\n`);
});
