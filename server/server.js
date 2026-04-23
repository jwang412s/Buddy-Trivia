import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import { getRandomQuestion, saveGame, config } from "./db.js";

const app = express();
const http = createServer(app);
const io = new Server(http, {
  cors: { origin: "*", methods: ["GET", "POST"] },
  maxHttpBufferSize: 1e6,       // 1MB max per message (avatar PNGs)
  pingTimeout: 30000,            // 30s before considering client dead
  pingInterval: 10000,           // ping every 10s
  connectTimeout: 10000,         // 10s to complete handshake
  transports: ["websocket", "polling"],
});

app.use(cors());
app.use(express.json());

// ── In-memory room state ────────────────────────────────────────────
const rooms = new Map();

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? generateRoomCode() : code;
}

function getRoomBySocket(socketId) {
  for (const [code, room] of rooms) {
    if (room.host === socketId || room.players.has(socketId))
      return { code, room };
  }
  return null;
}

// Lobby payload — lightweight, no avatars
function lobbyPayload(room) {
  const players = [...room.players.entries()].map(([id, p]) => ({
    id,
    name: p.name,
    pairedWith: p.pairedWith,
    hasAvatar: !!p.avatar,
  }));
  return { players, pairs: room.pairs };
}

function pickNextAsker(room) {
  if (!room.askerQueue || room.askerQueue.length === 0) {
    const ids = [...room.players.keys()];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    room.askerQueue = ids;
  }
  return room.askerQueue.shift();
}

function removeFromRoom(socket) {
  const found = getRoomBySocket(socket.id);
  if (!found) return;
  const { code, room } = found;

  if (socket.id === room.host) {
    io.to(code).emit("error", { message: "Host disconnected — room closed" });
    rooms.delete(code);
    socket.leave(code);
    console.log(`Room ${code} deleted (host left)`);
    return;
  }

  const player = room.players.get(socket.id);
  if (player?.pairedWith) {
    const partner = room.players.get(player.pairedWith);
    if (partner) partner.pairedWith = null;
    room.pairs = room.pairs.filter((p) => !p.includes(socket.id));
  }

  room.players.delete(socket.id);
  room.scores.delete(socket.id);
  socket.leave(code);

  io.to(code).emit("lobby-update", lobbyPayload(room));
}

// Check if all clients are ready, then advance
function checkReadyAndAdvance(code, room) {
  // Need: all players + host
  const needed = new Set([room.host, ...room.players.keys()]);
  for (const id of needed) {
    if (!room.readySet.has(id)) return;
  }
  // Everyone ready — clear and start next round
  room.readySet = null;
  room.readyTimeout = null;
  startNewRound(code, room);
}

// ── Socket.io Event Handling ────────────────────────────────────────
io.engine.on("connection_error", (err) => {
  console.log(`[Engine] Connection error: ${err.code} - ${err.message} (${err.context?.transport || 'unknown'})`);
});

io.on("connection", (socket) => {
  const addr = socket.handshake.address;
  const transport = socket.conn.transport.name;
  console.log(`Connected: ${socket.id} from ${addr} via ${transport} (total: ${io.engine.clientsCount})`);

  // ── Create Room ─────────────────────────────────────────────────
  socket.on("create-room", () => {
    const roomCode = generateRoomCode();
    const room = {
      host: socket.id,
      players: new Map(),
      pairs: [],
      gameState: "lobby",
      scores: new Map(),
      currentAsker: null,
      round: 0,
      usedQuestionIds: [],
      winScore: config.pointsToWin,
      readySet: null,
      readyTimeout: null,
    };
    rooms.set(roomCode, room);
    socket.join(roomCode);
    socket.emit("room-created", { roomCode });
    io.to(roomCode).emit("lobby-update", lobbyPayload(room));
    console.log(`Room ${roomCode} created by host`);
  });

  // ── Join Room ───────────────────────────────────────────────────
  socket.on("join-room", ({ roomCode, playerName }) => {
    const code = roomCode.toUpperCase();
    const room = rooms.get(code);
    if (!room) return socket.emit("error", { message: "Room not found" });
    if (room.gameState !== "lobby")
      return socket.emit("error", { message: "Game already in progress" });
    if (room.players.has(socket.id))
      return socket.emit("error", { message: "Already in room" });

    room.players.set(socket.id, { name: playerName, pairedWith: null, avatar: null });
    socket.join(code);
    socket.emit("room-joined", { roomCode: code });

    // Send existing avatars to the new player
    for (const [id, p] of room.players) {
      if (p.avatar && id !== socket.id) {
        socket.emit("avatar-update", { playerId: id, avatar: p.avatar });
      }
    }

    io.to(code).emit("lobby-update", lobbyPayload(room));
    console.log(`${playerName} joined room ${code}`);
  });

  // ── Pair Request ────────────────────────────────────────────────
  socket.on("pair-request", ({ targetId }) => {
    const found = getRoomBySocket(socket.id);
    if (!found) return socket.emit("error", { message: "Not in a room" });
    const { code, room } = found;

    const requester = room.players.get(socket.id);
    const target = room.players.get(targetId);
    if (!target) return socket.emit("error", { message: "Player not found" });
    if (requester.pairedWith || target.pairedWith)
      return socket.emit("error", { message: "Already paired" });

    requester.pairedWith = targetId;
    target.pairedWith = socket.id;
    room.pairs.push([socket.id, targetId]);
    io.to(code).emit("pair-formed", {
      pair: [
        { id: socket.id, name: requester.name },
        { id: targetId, name: target.name },
      ],
    });
    io.to(code).emit("lobby-update", lobbyPayload(room));
  });

  // ── Update Avatar (broadcast once, clients cache) ──────────────
  socket.on("update-avatar", ({ avatar }) => {
    const found = getRoomBySocket(socket.id);
    if (!found) return;
    const { code, room } = found;
    const player = room.players.get(socket.id);
    if (!player) return;
    player.avatar = avatar;
    // Broadcast the avatar to everyone in the room (one-time)
    io.to(code).emit("avatar-update", { playerId: socket.id, avatar });
    // Send lightweight lobby update (hasAvatar flag only)
    io.to(code).emit("lobby-update", lobbyPayload(room));
  });

  // ── Start Game ──────────────────────────────────────────────────
  socket.on("start-game", () => {
    const found = getRoomBySocket(socket.id);
    if (!found) return socket.emit("error", { message: "Not in a room" });
    const { code, room } = found;

    if (socket.id !== room.host)
      return socket.emit("error", { message: "Only the host can start" });
    if (room.players.size < 2)
      return socket.emit("error", { message: "Need at least 2 players to join" });

    const unpaired = [...room.players.values()].filter((p) => !p.pairedWith);
    if (unpaired.length > 0)
      return socket.emit("error", { message: "All players must be paired" });

    room.gameState = "playing";
    for (const id of room.players.keys()) room.scores.set(id, 0);
    room.round = 0;

    startNewRound(code, room);
  });

  // ── Submit Answer (Asker judges) ────────────────────────────────
  socket.on("submit-answer", ({ correct }) => {
    const found = getRoomBySocket(socket.id);
    if (!found) return;
    const { code, room } = found;

    if (socket.id !== room.currentAsker) return;

    const asker = room.players.get(socket.id);
    const partnerId = asker.pairedWith;
    const partner = room.players.get(partnerId);

    if (correct) {
      const newScore = (room.scores.get(partnerId) || 0) + 1;
      room.scores.set(partnerId, newScore);
    }

    const scores = Object.fromEntries(
      [...room.scores.entries()].map(([id, s]) => [room.players.get(id).name, s])
    );

    io.to(code).emit("score-update", {
      scores,
      lastResult: {
        asker: asker.name,
        answerer: partner?.name,
        correct,
      },
    });

    // Check for winner
    for (const [id, score] of room.scores) {
      if (score >= room.winScore) {
        const winner = room.players.get(id).name;
        room.gameState = "finished";
        io.to(code).emit("game-over", { winner, finalScores: scores });
        saveGame(code, winner, scores);
        return;
      }
    }

    // Wait for all clients to acknowledge before next round
    room.readySet = new Set();
    // Safety timeout — if someone doesn't ack within 5s, advance anyway
    room.readyTimeout = setTimeout(() => {
      if (room.readySet) {
        room.readySet = null;
        startNewRound(code, room);
      }
    }, 5000);
  });

  // ── Round Ready (client acknowledges score-update) ─────────────
  socket.on("round-ready", () => {
    const found = getRoomBySocket(socket.id);
    if (!found) return;
    const { code, room } = found;
    if (!room.readySet) return;

    room.readySet.add(socket.id);
    checkReadyAndAdvance(code, room);
  });

  // ── Leave Room (voluntary, e.g. "Play Again") ───────────────────
  socket.on("leave-room", () => {
    removeFromRoom(socket);
  });

  // ── Disconnect ──────────────────────────────────────────────────
  socket.on("disconnect", (reason) => {
    console.log(`Disconnected: ${socket.id} reason=${reason} (total: ${io.engine.clientsCount})`);
    removeFromRoom(socket);
  });
});

// ── Round Logic ─────────────────────────────────────────────────────
function startNewRound(code, room) {
  if (room.gameState !== "playing") return;

  // Clear any pending timeout
  if (room.readyTimeout) {
    clearTimeout(room.readyTimeout);
    room.readyTimeout = null;
  }

  room.round++;
  room.currentAsker = pickNextAsker(room);

  const question = getRandomQuestion(room.usedQuestionIds);
  if (question) room.usedQuestionIds.push(question.id);

  const asker = room.players.get(room.currentAsker);
  const partnerId = asker?.pairedWith;
  const partner = room.players.get(partnerId);

  io.to(code).emit("new-round", {
    round: room.round,
    askerId: room.currentAsker,
    askerName: asker?.name,
    askerAvatar: asker?.avatar || null,
    partnerName: partner?.name || null,
    partnerAvatar: partner?.avatar || null,
    question: question ? { id: question.id, text: question.text } : null,
  });
}

// ── REST Endpoints ──────────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  console.log(`[Health] Ping from ${req.ip}`);
  res.json({ status: "ok", rooms: rooms.size, connections: io.engine.clientsCount });
});

// ── Start Server ────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
http.listen(PORT, "0.0.0.0", () => {
  console.log(`🎮 BuddyTrivia server running on 0.0.0.0:${PORT}`);
});
