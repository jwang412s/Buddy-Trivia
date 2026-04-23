import { useState } from "react";
import useSocket from "./hooks/useSocket.js";
import Lobby from "./components/Lobby.jsx";
import GameView from "./components/GameView.jsx";
import Scoreboard from "./components/Scoreboard.jsx";
import AudioManager from "./components/AudioManager.jsx";

export default function App() {
  const sock = useSocket();
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState(null); // null | 'host' | 'join'
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  const handleCreate = () => {
    setAudioUnlocked(true); // user gesture unlocks AudioContext
    sock.createRoom();
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (name.trim() && joinCode.trim()) sock.joinRoom(joinCode.trim(), name.trim());
  };

  // ── Home Screen ──────────────────────────────────────────────────
  if (sock.gamePhase === "home") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <div className="max-w-sm w-full space-y-8">
          {/* Title */}
          <div className="text-center">
            <h1 className="text-4xl font-black bg-gradient-to-r from-brand-400 to-purple-400 bg-clip-text text-transparent">
              Buddy Trivia
            </h1>
            <p className="text-white/40 mt-2">How well do you know each other?</p>
          </div>

          {/* Connection Status */}
          <div className="flex flex-col items-center gap-2 text-sm">
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  sock.connected ? "bg-emerald-400" : "bg-red-400 animate-pulse"
                }`}
              />
              <span className="text-white/40">
                {sock.connected
                  ? "Connected"
                  : sock.connectionAttempt > 2
                  ? `Retrying... (attempt ${sock.connectionAttempt})`
                  : "Connecting..."}
              </span>
            </div>
            {!sock.connected && sock.connectionAttempt > 3 && (
              <div className="flex flex-col items-center gap-2">
                <button
                  onClick={sock.retryConnection}
                  className="px-4 py-1.5 rounded-lg bg-brand-500/20 text-brand-300 text-sm font-medium hover:bg-brand-500/30 transition-colors"
                >
                  Retry Connection
                </button>
                <p className="text-white/20 text-xs text-center">
                  Server: {sock.serverUrl}
                </p>
              </div>
            )}
          </div>

          {/* Mode Selection */}
          {!mode && (
            <div className="space-y-3">
              <button
                onClick={handleCreate}
                disabled={!sock.connected}
                className="btn-primary w-full"
              >
                Host a Game
              </button>
              <button
                onClick={() => setMode("join")}
                disabled={!sock.connected}
                className="btn-ghost w-full"
              >
                Join a Game
              </button>
            </div>
          )}

          {/* Join Flow */}
          {mode === "join" && (
            <form onSubmit={handleJoin} className="space-y-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="input text-center"
                maxLength={20}
                autoFocus
              />
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Room Code"
                className="input text-center tracking-[0.3em] uppercase"
                maxLength={4}
              />
              <button
                type="submit"
                disabled={!name.trim() || joinCode.length < 4}
                className="btn-primary w-full"
              >
                Join Room
              </button>
              <button
                type="button"
                onClick={() => setMode(null)}
                className="btn-ghost w-full"
              >
                Back
              </button>
            </form>
          )}

          {/* Error Display */}
          {sock.error && (
            <div className="p-3 bg-red-500/20 border border-red-500/30 rounded-xl text-red-300 text-sm text-center">
              {sock.error}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Host Audio (renders across lobby/playing/finished) ────────────
  const audioOverlay = sock.isHost && (
    <AudioManager gamePhase={sock.gamePhase} audioUnlocked={audioUnlocked} />
  );

  // ── Lobby ─────────────────────────────────────────────────────────
  if (sock.gamePhase === "lobby") {
    return (
      <div className="min-h-screen py-8">
        {audioOverlay}
        <Lobby
          roomCode={sock.roomCode}
          lobby={sock.lobby}
          myId={sock.myId}
          isHost={sock.isHost}
          avatars={sock.avatars}
          pairWith={sock.pairWith}
          startGame={sock.startGame}
          updateAvatar={sock.updateAvatar}
          error={sock.error}
        />
      </div>
    );
  }

  // ── Playing ───────────────────────────────────────────────────────
  if (sock.gamePhase === "playing") {
    return (
      <div className="min-h-screen py-8">
        {audioOverlay}
        <GameView
          round={sock.round}
          myId={sock.myId}
          isHost={sock.isHost}
          scores={sock.scores}
          lastResult={sock.lastResult}
          submitAnswer={sock.submitAnswer}
        />
      </div>
    );
  }

  // ── Finished ──────────────────────────────────────────────────────
  if (sock.gamePhase === "finished") {
    return (
      <div className="min-h-screen py-8">
        {audioOverlay}
        <Scoreboard
          winner={sock.winner}
          scores={sock.scores}
          resetToHome={sock.resetToHome}
        />
      </div>
    );
  }

  return null;
}
