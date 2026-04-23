import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";

// Connect directly to the backend server on port 3001.
// Using the same hostname the browser loaded the page from.
const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  `${window.location.protocol}//${window.location.hostname}:3001`;

export default function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [myId, setMyId] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [connectionAttempt, setConnectionAttempt] = useState(0);

  // Room state
  const [roomCode, setRoomCode] = useState(null);
  const [lobby, setLobby] = useState({ players: [], pairs: [] });

  // Avatar cache: { [playerId]: dataUrl }
  const [avatars, setAvatars] = useState({});

  // Game state
  const [gamePhase, setGamePhase] = useState("home");
  const [round, setRound] = useState(null);
  const [scores, setScores] = useState({});
  const [lastResult, setLastResult] = useState(null);
  const [winner, setWinner] = useState(null);
  const [error, setError] = useState(null);

  const createSocket = useCallback(() => {
    // Disconnect existing socket if any
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
    }

    const socket = io(SERVER_URL, {
      // Try polling first — it's more reliable on restrictive networks,
      // then auto-upgrade to websocket once connected
      transports: ["polling", "websocket"],
      upgrade: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      forceNew: true,
    });
    socketRef.current = socket;
    return socket;
  }, []);

  useEffect(() => {
    const socket = createSocket();

    socket.on("connect", () => {
      console.log(`[Socket] Connected as ${socket.id} via ${socket.io.engine.transport.name}`);
      setConnected(true);
      setMyId(socket.id);
    });

    socket.on("disconnect", (reason) => {
      console.log(`[Socket] Disconnected: ${reason}`);
      setConnected(false);
    });

    socket.on("connect_error", (err) => {
      console.log(`[Socket] Connection error: ${err.message}`);
      setConnectionAttempt((prev) => prev + 1);
    });

    socket.io.on("reconnect_attempt", (attempt) => {
      console.log(`[Socket] Reconnection attempt ${attempt}`);
      setConnectionAttempt(attempt);
    });

    socket.io.on("reconnect_failed", () => {
      console.log("[Socket] All reconnection attempts failed");
    });

    socket.on("room-created", ({ roomCode }) => {
      setRoomCode(roomCode);
      setIsHost(true);
      setGamePhase("lobby");
    });

    socket.on("room-joined", ({ roomCode }) => {
      setRoomCode(roomCode);
      setGamePhase("lobby");
    });

    socket.on("lobby-update", (data) => {
      setLobby(data);
    });

    // Avatar received — cache it client-side (sent once per player)
    socket.on("avatar-update", ({ playerId, avatar }) => {
      setAvatars((prev) => ({ ...prev, [playerId]: avatar }));
    });

    socket.on("pair-formed", () => {});

    socket.on("new-round", (data) => {
      setGamePhase("playing");
      setRound(data);
      setLastResult(null);
    });

    socket.on("score-update", ({ scores, lastResult }) => {
      setScores(scores);
      setLastResult(lastResult);
      // Tell server we've processed this update
      socket.emit("round-ready");
    });

    socket.on("game-over", ({ winner, finalScores }) => {
      setWinner(winner);
      setScores(finalScores);
      setGamePhase("finished");
    });

    socket.on("error", ({ message }) => {
      setError(message);
      setTimeout(() => setError(null), 4000);
    });

    return () => socket.disconnect();
  }, [createSocket]);

  const emit = useCallback(
    (event, data) => socketRef.current?.emit(event, data),
    []
  );

  const createRoom = useCallback(() => emit("create-room", {}), [emit]);

  const joinRoom = useCallback(
    (roomCode, playerName) => emit("join-room", { roomCode, playerName }),
    [emit]
  );

  const pairWith = useCallback(
    (targetId) => emit("pair-request", { targetId }),
    [emit]
  );

  const startGame = useCallback(() => emit("start-game", {}), [emit]);

  const submitAnswer = useCallback(
    (correct) => emit("submit-answer", { correct }),
    [emit]
  );

  const updateAvatar = useCallback(
    (avatar) => emit("update-avatar", { avatar }),
    [emit]
  );

  const resetToHome = useCallback(() => {
    emit("leave-room", {});
    setGamePhase("home");
    setIsHost(false);
    setRoomCode(null);
    setLobby({ players: [], pairs: [] });
    setAvatars({});
    setRound(null);
    setScores({});
    setLastResult(null);
    setWinner(null);
  }, [emit]);

  const retryConnection = useCallback(() => {
    setConnectionAttempt(0);
    createSocket();
  }, [createSocket]);

  return {
    connected,
    myId,
    isHost,
    roomCode,
    lobby,
    avatars,
    gamePhase,
    round,
    scores,
    lastResult,
    winner,
    error,
    connectionAttempt,
    serverUrl: SERVER_URL,
    createRoom,
    joinRoom,
    pairWith,
    startGame,
    submitAnswer,
    updateAvatar,
    resetToHome,
    retryConnection,
  };
}
