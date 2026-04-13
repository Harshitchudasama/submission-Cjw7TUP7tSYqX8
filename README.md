# 🎯 Digital Ice Breaker Game

A lightweight, real-time web board game for innovation workshops.  
Teams join instantly via QR code, take turns rolling a dice, and complete Move / Talk / Create prompts — no scoring, no winners, just energy.

---

## Prerequisites

- **Node.js 20+** (includes npm) — [nodejs.org](https://nodejs.org/)
- All participants must be able to reach the server URL (same local network, or a public IP/hostname)

---

## Quick Start

### Production mode

A single Node.js process serves the API, WebSocket, and the React SPA — all on one port. No Nginx needed.

```bash
# 1. Install dependencies and build the React SPA
npm install
npm run build          # → client/dist/

# 2. Configure environment if necessary
# cp server/.env.example server/.env
# Edit server/.env — set BASE_URL to the address players will open
# e.g. BASE_URL=http://192.168.1.10:3001

# 3. Start the server
npm start
```

Open **http://localhost:3001** in the browser connected to the projector / large screen.

| URL | Purpose |
|---|---|
| `http://localhost:3001/` | React SPA (host & player views) |
| `http://localhost:3001/api/...` | REST API |
| `http://localhost:3001/socket.io/...` | WebSocket |
| `http://localhost:3001/admin?key=...` | Prompt management |

---

### Development mode

Two hot-reload servers run concurrently — Vite on `:5173` proxies `/api` and `/socket.io` to the Express server on `:3001`.

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file  if necessary
# cp server/.env.example server/.env

# 3. Start both servers
npm run dev
```

Open **http://localhost:5173** to host a game.  
Players scan the QR code shown on screen, or navigate to **http://localhost:5173/join** manually.

---

## Environment Variables

File: `server/.env` (copy from `server/.env.example`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server listen port |
| `ADMIN_KEY` | `icebreaker-admin` | Secret key for the `/admin` panel URL |
| `BASE_URL` | `http://localhost:5173` | Base URL embedded in QR codes — must be reachable by players |
| `BOARD_COLS` | `6` | Number of board columns |
| `BOARD_ROWS` | `4` | Number of board rows (total cells = `BOARD_COLS × BOARD_ROWS`) |

> **Dev:** keep `BASE_URL=http://localhost:5173` (Vite proxy forwards requests to `:3001`)  
> **Prod:** set `BASE_URL=http://localhost:3001` or `http://YOUR_PUBLIC_IP:3001`

---

## How to Host a Game

1. Open the host URL in a browser connected to a projector or large screen.
2. Enter **2–6 team names** and click **🚀 Start Session**.
3. The screen shows a **QR code** and a **4-letter join code** (e.g. `A4BK`).
4. Players scan the QR code — or open the join URL manually on their phones.
5. Each team picks one **Captain** who will roll the dice for that team.
6. Click **▶ Start Game** once teams are ready.

**Gameplay loop:**
- Active team's Captain taps **🎲 Roll the Dice** on their phone.
- The team's token moves on the shared board and a prompt appears.
- Team completes the activity.
- Host clicks **✅ Team is Done — Next Turn**.
- Turn passes to the next team automatically.

Click **🔚 End Game** at any time to wrap up.

### Wildcard spaces 🃏
When a team lands on a Wildcard cell, the host picks the category (Move / Talk / Create) from the sidebar — a matching prompt is then shown to everyone.

---

## Managing Prompts

Open the admin panel in a browser. Using the default key:

```
http://localhost:3001/admin?key=icebreaker-admin
```

> If you changed `ADMIN_KEY` in `server/.env`, replace `icebreaker-admin` with that value.

| Action | How |
|---|---|
| **Add prompt** | Click **+ Add Prompt** → type text → choose type → press Enter or ✓ |
| **Edit prompt** | Click the prompt text to edit inline; choose type from the dropdown |
| **Disable / Enable** | Toggle the switch in the **On** column |
| **Delete** | Click 🗑 and confirm |
| **Filter by type** | Use the tabs: All / Move / Talk / Create / Wildcard |

Changes take effect immediately; prompts already shown in an active session won't repeat.

---

## Project Structure

```
/
├── server/
│   ├── index.js              # Express + Socket.io entry point
│   ├── db.js                 # SQLite init + seed prompts
│   ├── data/app.db           # SQLite database (auto-created on first run)
│   ├── .env                  # Environment variables (git-ignored)
│   ├── .env.example          # Template
│   ├── routes/
│   │   ├── sessions.js       # POST /api/sessions
│   │   └── admin.js          # CRUD /api/admin/prompts
│   └── game/
│       ├── sessionStore.js   # In-memory Map<sessionId, GameState>
│       ├── board.js          # 24-cell snake board definition
│       └── socketHandlers.js # All Socket.io event handlers
├── client/
│   ├── src/
│   │   ├── App.jsx           # React Router
│   │   ├── socket.js         # Socket.io client singleton
│   │   ├── constants.js      # Prompt type colors / icons
│   │   ├── hooks/useGameSession.js
│   │   ├── views/
│   │   │   ├── HostSetup.jsx
│   │   │   ├── HostGame.jsx
│   │   │   ├── PlayerJoin.jsx
│   │   │   └── AdminView.jsx
│   │   └── components/
│   │       ├── GameBoard.jsx
│   │       ├── PromptCard.jsx
│   │       ├── DiceRoller.jsx
│   │       └── QRDisplay.jsx
│   └── vite.config.js        # Proxy /api + /socket.io → :3001
├── package.json              # Monorepo root (npm workspaces)
└── README.md
```

---

## AWS EC2 Deployment

```bash
# On EC2 (Ubuntu / Amazon Linux)
git clone <your-repo> && cd digital-ice-breaker-game

# Install Node.js 20+
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install dependencies and build
npm install
npm run build

# Configure environment
cp server/.env.example server/.env
nano server/.env   # set BASE_URL=http://YOUR_EC2_PUBLIC_IP:3001

# Run with pm2 for persistence across reboots
npm install -g pm2
pm2 start server/index.js --name icebreaker
pm2 save && pm2 startup
```

Open port `3001` in your EC2 Security Group inbound rules.

---

## Known Limitations

| Limitation | Notes |
|---|---|
| **Session persistence** | Game state is in-memory; a server restart ends all active sessions. Intentional for MVP — sessions are ephemeral. |
| **No authentication** | The admin panel is protected by a shared URL key only. Keep the admin URL internal. |
| **Single process** | In-memory sessions don't replicate across server instances. Add a Redis Socket.io adapter for horizontal scaling. |
| **Network requirement** | All participants must be able to reach the server URL — use a public IP or ensure everyone is on the same local network. |
| **Mobile browser** | Tested on modern Chrome and Safari. No app install required. |

---

## Tech Stack

| Layer | Choice |
|---|---|
| Runtime | Node.js + Express |
| Real-time | Socket.io |
| Database | SQLite (better-sqlite3) |
| Session state | In-memory JS Map |
| Frontend | React 19 + Vite |
| Routing | React Router v7 |
| QR codes | `qrcode` npm package |
| Styling | Plain CSS with custom properties |

