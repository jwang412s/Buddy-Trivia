# 🎉 Buddy Trivia

A real-time multiplayer trivia game for couples and friends, designed to be played on your local network. The host runs a room from a laptop while players join from their phones on the same Wi-Fi.

---

## How to Play

### Setup
1. **Host** opens the app on a laptop and clicks **Host a Game** — a 4-letter room code appears.
2. **Players** open the app on their phones, click **Join a Game**, and enter the room code.
3. Each player **draws their avatar** before the game starts.
4. Players **pair up** by tapping each other's names in the lobby.
5. Once all pairs are set, the host clicks **Start Game**.

### Gameplay
- Each round, a random player becomes the **Asker**.
- The Asker reads the on-screen question **out loud** to their partner.
- The partner answers out loud — no typing needed.
- The Asker taps **✓ Correct** or **✗ Wrong** to score the round.
- The host screen shows an animated scene with both players' avatars.
- First player to reach the target score wins! 🏆

### Turn Order
Asker roles rotate in a shuffled round-robin — everyone gets a turn before anyone repeats.

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or later
- All devices on the **same Wi-Fi network**

### Install

```bash
git clone https://github.com/jwang412s/Buddy-Trivia.git
cd Buddy-Trivia
cd server && npm install && cd ../client && npm install && cd ..
```

### Start

Open **two terminal tabs** from the `Buddy-Trivia` folder:

**Tab 1 — Backend**
```bash
cd server && node server.js
```

**Tab 2 — Frontend**
```bash
cd client && npx vite --host
```

### Connect

| Device | URL |
|--------|-----|
| Host (laptop) | `http://localhost:5173` |
| Players (phones) | `http://<your-laptop-ip>:5173` |

**Find your laptop's local IP:**
```bash
# macOS
ipconfig getifaddr en0

# Windows
ipconfig | findstr IPv4

# Linux
hostname -I
```

---

## Configuration

Edit **`game.config.json`** in the project root to customize the game:

```json
{
  "pointsToWin": 10,
  "questions": [
    { "text": "What is my biggest pet peeve?" },
    { "text": "What song would play as my entrance theme?" },
    { "text": "What would I spend a surprise $500 on?" }
  ]
}
```

| Field | Description |
|-------|-------------|
| `pointsToWin` | Score a player needs to reach to win |
| `questions` | Array of questions — add, remove, or reorder freely |

Changes take effect on the next server restart.

---

## Project Structure

```
Buddy-Trivia/
├── assets/
│   └── audio/               # Background music tracks
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # UI components (Lobby, GameView, Scoreboard, etc.)
│   │   ├── hooks/
│   │   │   └── useSocket.js # Central Socket.io state manager
│   │   └── App.jsx
│   └── vite.config.js
├── server/
│   ├── server.js            # Express + Socket.io game server
│   └── db.js                # SQLite (game history) + config loader
└── game.config.json         # Questions and win condition
```

---

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Socket.io Client
- **Backend:** Node.js, Express, Socket.io
- **Database:** SQLite (via better-sqlite3) — stores game history only
- **Real-time:** WebSocket with HTTP long-polling fallback
