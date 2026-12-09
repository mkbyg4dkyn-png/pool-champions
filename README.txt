# POOL CHAMPIONS — starter multiplayer prototype

## Files
- `index.html` — game page and UI
- `game.js` — Three.js 3D pool and browser controls
- `worker.js` — Cloudflare Worker entry point
- `room.js` — Durable Object room and WebSocket synchronization
- `wrangler.toml` — Cloudflare deployment configuration

## 1) Deploy the multiplayer server
1. Install Node.js on a computer.
2. Install Wrangler: `npm install -g wrangler`
3. In this folder run: `wrangler login`
4. Run: `wrangler deploy`
5. Copy the deployed `https://...workers.dev` URL.

## 2) Connect the website
Open `game.js` and replace:
`https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev`
with your deployed Worker URL.

## 3) Publish the website
Upload `index.html` and `game.js` to a GitHub repository and enable GitHub Pages.
Keep both files in the repository root.

## Current prototype scope
This is an early multiplayer foundation: players in the same room see each other's positions, share a ball, and see a synchronized score. It is not yet a complete official-rules 7v7 simulation. The next development pass should add possession validation, proper pass targeting, swimming animations, goalkeeper controls, match phases, team balancing/limits, reconnection, anti-cheat validation, and production rate limits.
