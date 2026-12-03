// Gestion des salles : codes à 4 lettres, joueurs, reconnexions, lancement des jeux.
const crypto = require('crypto');
const { GameContext, publicPlayer } = require('./engine');
const { verifyAccount } = require('./auth');

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O (confusion avec 1 et 0)
const MAX_PLAYERS = 10;
const MAX_NAME = 14;
const COLORS = ['#8fd8ff', '#ffb36b', '#c9a7ff', '#ff8ad8', '#7cf0c9', '#ffe28a', '#ff7b8f', '#a5b4ff', '#6ee7f9', '#f0abfc'];
// Noms d'icônes (voir public/js/icons.js) utilisés comme avatars des joueurs invités.
const AVATARS = ['star', 'heart', 'bolt', 'moon', 'leaf', 'flame', 'diamond', 'ghost', 'rocket', 'music', 'sun', 'cloud'];
const HOST_GRACE_MS = 15 * 60 * 1000; // salle conservée 15 min sans écran principal
const MAX_IDLE_MS = 4 * 60 * 60 * 1000;

const id = () => crypto.randomBytes(8).toString('hex');

class Room {
  constructor(manager, code) {
    this.manager = manager;
    this.io = manager.io;
    this.code = code;
    this.hostSockets = new Set();
    this.hostLeftAt = null;
    this.lastActivity = Date.now();
    this.players = new Map(); // id -> joueur
    this.phase = 'lobby'; // lobby | playing | results
    this.ctx = null;
    this.gameId = null;
    this.hostView = null;
    this.playerViews = new Map();
    this.results = null;
    this.archive = []; // réponses écrites pendant la soirée (utilisées par certains jeux, ex. Le Procès)
  }

  // ---------- Joueurs ----------

  playerList() {
    return [...this.players.values()];
  }

  activePlayers() {
    return this.playerList().filter((p) => p.connected);
  }

  vip() {
    return this.playerList().find((p) => p.connected) || null;
  }

  addPlayer(name, account = null) {
    const used = new Set(this.playerList().map((p) => p.color));
    const usedAvatars = new Set(this.playerList().map((p) => p.avatar));
    const player = {
      id: id(),
      token: id() + id(),
      name,
      color: COLORS.find((c) => !used.has(c)) || COLORS[this.players.size % COLORS.length],
      avatar: AVATARS.find((a) => !usedAvatars.has(a)) || AVATARS[this.players.size % AVATARS.length],
      uid: account?.uid || null, // compte Google (null = invité)
      photo: account?.photo || null,
      connected: false,
      socketId: null,
      joinedAt: Date.now(),
    };
    this.players.set(player.id, player);
    return player;
  }

  removePlayer(playerId) {
    const p = this.players.get(playerId);
    if (!p) return;
    if (p.socketId) {
      const s = this.io.sockets.sockets.get(p.socketId);
      s?.emit('player:kicked');
      s?.leave(this.code);
      if (s) s.data = {};
    }
    this.players.delete(playerId);
    this.playerViews.delete(playerId);
    this.ctx?._playersChanged();
    this.broadcast();
  }

  // ---------- Vues ----------

  setHostView(view) {
    this.hostView = view;
    this.emitHost();
    // Les spectateurs suivent ce qui se passe à l'écran depuis leur téléphone.
    for (const p of this.players.values()) if (this.isSpectator(p)) this.emitPlayer(p.id);
  }

  /** Joueur arrivé pendant une partie : il regarde jusqu'à la fin, puis joue à la suivante. */
  isSpectator(p) {
    return this.phase === 'playing' && !!this.ctx && !this.ctx.roster.includes(p.id);
  }

  spectatorView() {
    const v = this.hostView || {};
    const gameName = this.manager.games.list().find((g) => g.id === this.gameId)?.name || 'la partie';
    let onScreen = String(v.type === 'scores' ? (v.title || 'Classement') : (v.text || v.title || ''));
    if (onScreen.length > 180) onScreen = onScreen.slice(0, 180).replace(/\s+\S*$/, '') + '…';
    return {
      type: 'wait',
      icon: 'eye',
      title: 'Mode spectateur',
      text: `${gameName} est en cours. Vous jouerez dès la prochaine partie !`,
      note: onScreen || null,
      noteTitle: "En ce moment à l'écran",
      noteIcon: 'tv',
    };
  }

  setPlayerView(playerId, view) {
    this.playerViews.set(playerId, view);
    this.emitPlayer(playerId);
  }

  // ---------- Envoi de l'état ----------

  hostState() {
    return {
      code: this.code,
      joinUrls: this.manager.joinUrls(),
      games: this.manager.games.list(),
      players: this.playerList().map((p) => ({ ...publicPlayer(p), connected: p.connected, vip: p === this.vip(), spectator: this.isSpectator(p) })),
      maxPlayers: MAX_PLAYERS,
      phase: this.phase,
      game: this.gameId ? this.manager.games.list().find((g) => g.id === this.gameId) : null,
      view: this.phase === 'playing' ? withTimeLeft(this.hostView) : null,
      results: this.phase === 'results' ? this.results : null,
    };
  }

  playerState(p) {
    const isVip = p === this.vip();
    const inGame = this.phase === 'playing' && this.ctx?.roster.includes(p.id);
    let view = null;
    if (this.phase === 'playing') {
      view = inGame
        ? this.playerViews.get(p.id) || { type: 'wait', title: 'Ça commence…' }
        : this.spectatorView();
    }
    const myResult = this.results?.ranking.find((r) => r.id === p.id);
    return {
      code: this.code,
      me: { ...publicPlayer(p), vip: isVip, spectator: this.isSpectator(p) },
      phase: this.phase,
      game: this.gameId ? this.manager.games.list().find((g) => g.id === this.gameId) : null,
      games: isVip ? this.manager.games.list() : null,
      playerCount: this.activePlayers().length,
      view: withTimeLeft(view),
      result: this.phase === 'results' ? (myResult || null) : null,
    };
  }

  emitHost() {
    const state = this.hostState();
    for (const sid of this.hostSockets) this.io.to(sid).emit('host:state', state);
  }

  emitPlayer(playerId) {
    const p = this.players.get(playerId);
    if (p?.socketId) this.io.to(p.socketId).emit('player:state', this.playerState(p));
  }

  broadcast() {
    this.emitHost();
    for (const p of this.players.values()) this.emitPlayer(p.id);
  }

  // ---------- Parties ----------

  start(gameId) {
    const game = this.manager.games.get(gameId);
    if (!game) return 'Jeu introuvable';
    if (this.phase === 'playing') return 'Une partie est déjà en cours';
    const count = this.activePlayers().length;
    if (count < game.minPlayers) return `Il faut au moins ${game.minPlayers} joueur(s) pour ${game.name}`;
    if (count > game.maxPlayers) return `${game.name} se joue à ${game.maxPlayers} joueurs maximum`;

    const ctx = new GameContext(this, game);
    this.ctx = ctx;
    this.gameId = gameId;
    this.phase = 'playing';
    this.results = null;
    this.hostView = { type: 'title', title: game.name, subtitle: game.icon, text: game.description };
    this.playerViews.clear();
    this.broadcast();

    Promise.resolve()
      .then(() => game.run(ctx))
      .then(() => {
        if (ctx.aborted || this.ctx !== ctx) return;
        this.results = { gameId, ranking: ctx.ranking() };
        this.phase = 'results';
        this.ctx = null;
        this.broadcast();
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') console.error(`Erreur dans le jeu "${gameId}" :`, err);
        if (this.ctx === ctx) this.backToLobby();
      });
    return null;
  }

  backToLobby() {
    this.ctx?._abort();
    this.ctx = null;
    this.phase = 'lobby';
    this.gameId = null;
    this.results = null;
    this.hostView = null;
    this.playerViews.clear();
    this.broadcast();
  }

  touch() {
    this.lastActivity = Date.now();
  }
}

class RoomManager {
  constructor(io, games) {
    this.io = io;
    this.games = games;
    this.rooms = new Map();
    this.joinUrls = () => [];
    setInterval(() => this.cleanup(), 60 * 1000).unref();
  }

  newCode() {
    let code;
    do {
      code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  cleanup() {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      const hostGone = room.hostSockets.size === 0 && room.hostLeftAt && now - room.hostLeftAt > HOST_GRACE_MS;
      if (hostGone || now - room.lastActivity > MAX_IDLE_MS) {
        room.ctx?._abort();
        this.io.to(code).emit('room:closed');
        this.rooms.delete(code);
      }
    }
  }

  attach() {
    this.io.on('connection', (socket) => {
      const roomOf = () => this.rooms.get(socket.data.code);
      const playerOf = () => roomOf()?.players.get(socket.data.playerId);
      const reply = (cb, payload) => typeof cb === 'function' && cb(payload);

      // ===== Écran principal =====
      socket.on('host:create', (payload, cb) => {
        const wanted = String(payload?.resume || '').toUpperCase();
        let room = this.rooms.get(wanted);
        if (!room) {
          room = new Room(this, this.newCode());
          this.rooms.set(room.code, room);
        }
        socket.data = { code: room.code, role: 'host' };
        socket.join(room.code);
        room.hostSockets.add(socket.id);
        room.hostLeftAt = null;
        room.touch();
        reply(cb, { ok: true, code: room.code });
        room.emitHost();
      });

      socket.on('host:start', ({ gameId } = {}, cb) => {
        const room = roomOf();
        if (!room || socket.data.role !== 'host') return reply(cb, { ok: false, error: 'Salle introuvable' });
        room.touch();
        const error = room.start(gameId);
        reply(cb, { ok: !error, error });
      });

      socket.on('host:skip', () => {
        const room = roomOf();
        if (room && socket.data.role === 'host') room.ctx?._skip();
      });

      socket.on('host:lobby', () => {
        const room = roomOf();
        if (room && socket.data.role === 'host') room.backToLobby();
      });

      socket.on('host:kick', ({ playerId } = {}) => {
        const room = roomOf();
        if (room && socket.data.role === 'host') room.removePlayer(playerId);
      });

      // ===== Téléphones =====
      socket.on('player:join', async ({ code, name, token, idToken } = {}, cb) => {
        const room = this.rooms.get(String(code || '').trim().toUpperCase());
        if (!room) return reply(cb, { ok: false, error: 'Aucune salle avec ce code' });
        room.touch();

        // Compte Google facultatif : le jeton est vérifié par Firebase.
        const account = await verifyAccount(idToken);
        if (idToken && !account) return reply(cb, { ok: false, error: 'Connexion Google expirée, reconnectez-vous' });

        // Reconnexion : jeton enregistré sur le téléphone, ou même compte Google.
        let player = token ? room.playerList().find((p) => p.token === token) : null;
        if (!player && account) player = room.playerList().find((p) => p.uid === account.uid) || null;
        if (!player) {
          const clean = String(name || account?.name || '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
          if (!clean) return reply(cb, { ok: false, error: 'Choisissez un pseudo' });
          if (room.playerList().some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
            return reply(cb, { ok: false, error: 'Ce pseudo est déjà pris' });
          }
          if (room.players.size >= MAX_PLAYERS) return reply(cb, { ok: false, error: 'La salle est pleine' });
          player = room.addPlayer(clean, account);
        } else if (player.socketId && player.socketId !== socket.id) {
          // Le même joueur se reconnecte depuis un nouvel onglet : on déconnecte l'ancien.
          this.io.sockets.sockets.get(player.socketId)?.disconnect(true);
        }

        player.socketId = socket.id;
        player.connected = true;
        socket.data = { code: room.code, role: 'player', playerId: player.id };
        socket.join(room.code);
        reply(cb, { ok: true, code: room.code, token: player.token, playerId: player.id });
        room.ctx?._playersChanged();
        room.broadcast();
      });

      socket.on('player:answer', ({ askId, value } = {}) => {
        const room = roomOf();
        const player = playerOf();
        if (!room || !player || !room.ctx) return;
        room.touch();
        room.ctx._receive(player.id, askId, value);
      });

      // Le VIP (premier joueur) peut piloter la salle depuis son téléphone.
      socket.on('player:start', ({ gameId } = {}, cb) => {
        const room = roomOf();
        const player = playerOf();
        if (!room || !player || room.vip() !== player) return reply(cb, { ok: false, error: 'Seul le VIP peut lancer un jeu' });
        room.touch();
        const error = room.start(gameId);
        reply(cb, { ok: !error, error });
      });

      socket.on('player:lobby', () => {
        const room = roomOf();
        const player = playerOf();
        if (room && player && room.vip() === player && room.phase === 'results') room.backToLobby();
      });

      socket.on('player:leave', () => {
        const room = roomOf();
        const player = playerOf();
        if (room && player) room.removePlayer(player.id);
      });

      socket.on('disconnect', () => {
        const room = roomOf();
        if (!room) return;
        if (socket.data.role === 'host') {
          room.hostSockets.delete(socket.id);
          if (room.hostSockets.size === 0) room.hostLeftAt = Date.now();
          return;
        }
        const player = playerOf();
        if (player && player.socketId === socket.id) {
          player.connected = false;
          player.socketId = null;
          room.ctx?._playersChanged();
          room.broadcast();
        }
      });
    });
  }
}

// Convertit l'échéance absolue (serveur) en temps restant, pour ne pas dépendre de l'horloge des appareils.
function withTimeLeft(view) {
  if (!view || !view.deadline) return view;
  const { deadline, ...rest } = view;
  return { ...rest, timeLeft: Math.max(0, deadline - Date.now()) };
}

module.exports = { RoomManager };
