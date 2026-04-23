import { useEffect, useRef, useState } from "react";

const TRACKS = {
  lobby: "/assets/audio/Waiting_for_the_Dice.mp3",
  game: "/assets/audio/Sunday_Afternoon_Coffee.mp3",
};

// Sunday Afternoon Coffee seamless loop boundaries (seconds)
const GAME_LOOP_START = 5.0;
const GAME_LOOP_END = 16.0;

const FADE_MS = 500;
const FADE_STEPS = 25;

/**
 * Fade a single audio element to a target volume.
 * Returns a cleanup function that cancels the fade.
 */
function fadeAudio(audio, targetVol, onDone) {
  if (!audio) return () => {};

  const startVol = audio.volume;
  const delta = targetVol - startVol;
  if (Math.abs(delta) < 0.01) {
    audio.volume = targetVol;
    if (targetVol === 0) {
      audio.pause();
      audio.currentTime = 0;
    }
    onDone?.();
    return () => {};
  }

  const stepTime = FADE_MS / FADE_STEPS;
  let step = 0;

  const id = setInterval(() => {
    step++;
    audio.volume = Math.max(0, Math.min(1, startVol + delta * (step / FADE_STEPS)));

    if (step >= FADE_STEPS) {
      clearInterval(id);
      audio.volume = targetVol;
      if (targetVol === 0) {
        audio.pause();
        audio.currentTime = 0;
      }
      onDone?.();
    }
  }, stepTime);

  return () => clearInterval(id);
}

/**
 * AudioManager — host-only component.
 *
 * Props:
 *   gamePhase: "home" | "lobby" | "playing" | "finished"
 *   audioUnlocked: boolean — whether the user has clicked to unlock AudioContext
 */
export default function AudioManager({ gamePhase, audioUnlocked }) {
  const lobbyRef = useRef(null);
  const gameRef = useRef(null);
  const lobbyFadeRef = useRef(() => {});
  const gameFadeRef = useRef(() => {});
  const [volume, setVolume] = useState(0.5);
  const volumeRef = useRef(volume);

  // Keep volumeRef in sync
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  // ── Initialize Audio elements once ──────────────────────────────
  useEffect(() => {
    const lobby = new Audio(TRACKS.lobby);
    lobby.loop = true;
    lobby.preload = "auto";
    lobby.volume = 0;

    const game = new Audio(TRACKS.game);
    game.loop = false;
    game.preload = "auto";
    game.volume = 0;

    // Seamless loop: when gameplay track hits the end mark, jump back
    const onTimeUpdate = () => {
      if (game.currentTime >= GAME_LOOP_END) {
        game.currentTime = GAME_LOOP_START;
      }
    };
    game.addEventListener("timeupdate", onTimeUpdate);

    lobbyRef.current = lobby;
    gameRef.current = game;

    return () => {
      game.removeEventListener("timeupdate", onTimeUpdate);
      lobby.pause();
      game.pause();
      lobbyFadeRef.current();
      gameFadeRef.current();
    };
  }, []);

  // ── React to phase changes ──────────────────────────────────────
  useEffect(() => {
    if (!audioUnlocked) return;
    const lobby = lobbyRef.current;
    const game = gameRef.current;
    if (!lobby || !game) return;

    // Cancel any in-progress fades
    lobbyFadeRef.current();
    gameFadeRef.current();

    if (gamePhase === "lobby" || gamePhase === "finished") {
      // Hard-stop the game track immediately, then fade lobby in
      game.pause();
      game.currentTime = 0;
      game.volume = 0;
      lobby.play().catch(() => {});
      lobbyFadeRef.current = fadeAudio(lobby, volumeRef.current);
    } else if (gamePhase === "playing") {
      game.currentTime = GAME_LOOP_START;
      game.play().catch(() => {});
      gameFadeRef.current = fadeAudio(game, volumeRef.current);
      lobbyFadeRef.current = fadeAudio(lobby, 0);
    } else {
      // home or unknown — silence both
      lobbyFadeRef.current = fadeAudio(lobby, 0);
      gameFadeRef.current = fadeAudio(game, 0);
    }
  }, [gamePhase, audioUnlocked]);

  // ── React to volume slider changes ──────────────────────────────
  useEffect(() => {
    const lobby = lobbyRef.current;
    const game = gameRef.current;
    if (!lobby || !game) return;

    if (!lobby.paused) lobby.volume = volume;
    if (!game.paused) game.volume = volume;
  }, [volume]);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-black/60 backdrop-blur-sm border border-white/10 rounded-full px-4 py-2">
      <svg
        className="w-4 h-4 text-white/50 shrink-0"
        fill="currentColor"
        viewBox="0 0 24 24"
      >
        <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
      </svg>
      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={volume}
        onChange={(e) => setVolume(parseFloat(e.target.value))}
        className="w-20 h-1.5 accent-brand-500 cursor-pointer"
      />
    </div>
  );
}
