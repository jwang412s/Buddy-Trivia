import Database from "better-sqlite3";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, "..");
const db = new Database(join(__dirname, "trivia.db"));

// Enable WAL mode for better concurrent read performance
db.pragma("journal_mode = WAL");

// ── Load config ─────────────────────────────────────────────────────
function loadConfig() {
  const raw = readFileSync(join(projectRoot, "game.config.json"), "utf-8");
  return JSON.parse(raw);
}

export const config = loadConfig();

// ── Schema ──────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS game_history (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    room_code  TEXT NOT NULL,
    winner     TEXT,
    played_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS score_history (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id     INTEGER REFERENCES game_history(id),
    player_name TEXT NOT NULL,
    score       INTEGER NOT NULL
  );
`);

// ── Questions (from game.config.json) ───────────────────────────────

/** Get a random question, optionally excluding indices already used */
export function getRandomQuestion(excludeIndices = []) {
  const questions = config.questions;
  const available = questions.filter((_, i) => !excludeIndices.includes(i));
  const pool = available.length > 0 ? available : questions;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return { id: questions.indexOf(pick), text: pick.text, category: pick.category };
}

/** Save a completed game */
export function saveGame(roomCode, winnerName, scores) {
  const insertGame = db.prepare(
    "INSERT INTO game_history (room_code, winner) VALUES (?, ?)"
  );
  const insertScore = db.prepare(
    "INSERT INTO score_history (game_id, player_name, score) VALUES (?, ?, ?)"
  );

  const save = db.transaction(() => {
    const { lastInsertRowid } = insertGame.run(roomCode, winnerName);
    for (const [name, score] of Object.entries(scores)) {
      insertScore.run(lastInsertRowid, name, score);
    }
    return lastInsertRowid;
  });

  return save();
}

/** Get recent game history */
export function getRecentGames(limit = 10) {
  return db
    .prepare(
      `SELECT g.*, json_group_array(json_object('name', s.player_name, 'score', s.score)) as players
       FROM game_history g
       LEFT JOIN score_history s ON s.game_id = g.id
       GROUP BY g.id
       ORDER BY g.played_at DESC
       LIMIT ?`
    )
    .all(limit);
}

export default db;
