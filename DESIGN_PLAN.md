# Strike Protocol — Design & Implementation Plan

> A CS2-inspired 3D multiplayer web tactical shooter built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Three.js**, **Zustand**, and **PeerJS (WebRTC)** — engineered for zero-config deployment on **Vercel**.

---

## 1. Game Concept & CS2 Core Loop

**Strike Protocol** delivers the high-stakes round-based tactical loop of Counter-Strike 2 directly in the browser with no downloads:

- **Two Teams**: Counter-Terrorists (`CT`) defend Bomb Sites **A** and **B** (or defuse planted C4); Terrorists (`T`) breach a site and detonate C4 (or eliminate all CTs).
- **Round Phases**:
  1. `FREEZE` (**5s**): Players spawn at CT/T bases, buy weapons and gear (`B`), and strategize. Movement is locked while buying.
  2. `LIVE` (**115s**): Full combat. Terrorists carry the C4 and must plant on A or B (`E`, 3.2s hold).
  3. `BOMB_PLANTED` (**40s**): Accelerated beep timer, red LED beacon, bomb alert banner. CTs must hold `E` on the bomb (5s defuse) or lose the round.
  4. `ROUND_END` (**4s**): Economy awards, killfeed freeze, winner banner.
  5. `MATCH_END`: First to **7** (Short MR6) or **13** (Standard MR12) rounds wins. Players can submit their match stats to the **Global Leaderboard** for CS Rating (ELO) calculation.
- **Economy System**:
  - Starting cash: `$800` (pistol round).
  - Win bonus: `$3,250` (elimination / time / defuse) or `$3,500` (detonation).
  - Loss bonus: escalates `$1,400 -> $1,900 -> $2,400 -> $2,900 -> $3,400`.
  - Kill rewards: Knife `$1,500`, SMG (MP9) `$600`, Rifle/Pistol `$300`, AWP `$100`.
  - Bomb plant bonus: `+$300` planter, `+$800` team if round lost after plant.
  - Max cash: `$16,000`.
- **Tactical Gunplay**:
  - Hitscan raycasting with exact **hitbox zone multipliers** (`head`, `body`, `limb`).
  - Armor & Helmet reduction using per-weapon `armorPenetration`.
  - **Counter-strafing & movement inaccuracy**: moving dramatically increases spread; Shift-walking (`walk`) or crouching (`crouch`) tightens bloom.
  - **Recoil & Recovery**: consecutive shots kick the pitch and viewmodel upward with smooth exponential decay.
  - **Utility**: Flashbang (`flash`, radial blind whiteout scaled by view angle & line-of-sight) and Smoke Grenade (`smoke`, expanding volumetric cloud that obscures sightlines).

---

## 2. 3D Character Animation System

### Third-Person Articulated Humanoid (`src/game/characterRig.ts`)
Each player and bot is constructed from a procedural hierarchical Three.js skeleton so zero external `.glb` downloads are required and loading is instant:

```text
root (world position + yaw)
└── pelvis (bobbing, crouch drop, death collapse)
    ├── torso (tactical vest, armor plates, team insignia, C4 pack on back)
    │   ├── head (CT helmet + cyan visor / T balaclava + amber goggles)
    │   ├── leftArmPivot (upper arm) -> leftForearm (gloved hand)
    │   └── rightArmPivot (upper arm) -> rightForearm -> weaponMount (3D weapon mesh)
    ├── leftLegPivot (thigh) -> leftShin (boot)
    └── rightLegPivot (thigh) -> rightShin (boot)
```

- **Animation State Machine (`AnimState`)**:
  - `idle`: Subtle breathing sway on torso and arms.
  - `walk`: Measured low-amplitude leg stride + stabilized aim arms.
  - `run`: Fast high-amplitude leg cycle + arm counter-swing + forward lean.
  - `crouch`: Pelvis drops `-0.42m`, knees bend outward, tightened shoulder silhouette.
  - `jump`: Tucked knees + angled arms while airborne.
  - `shoot`: Crisp right-arm recoil kickback and upper-torso jolt.
  - `reload`: Left arm reaches across to magazine well, tilted rifle cant.
  - `plant`: Deep crouch with right hand lowering toward C4 keypad.
  - `death`: Rapid backward/sideways tip-over fall with limbs settling on the floor.
- **Hitbox Zones**: Every mesh stores `userData = { playerId, hitZone: 'head' | 'body' | 'limb' }`, enabling authentic CS2 headshots, chest/stomach hits, and reduced-damage leg/arm tags directly from Three.js raycasts.

### First-Person ViewModel (`src/game/viewModel.ts`)
Attached to the local `PerspectiveCamera` with distinct procedural 3D weapon silhouettes (`knife`, `usp`, `glock`, `deagle`, `mp9`, `ak47`, `m4a4`, `awp`, `flash`, `smoke`):
- Idle breathing motion
- Strafe/walk figure-8 weapon bob
- Mouse-look inertia sway
- Recoil kickback + dynamic muzzle flash light/mesh
- Reload drop-and-cant cycle
- Weapon draw raise animation
- Knife slash arc

---

## 3. Vercel-Native Multiplayer Architecture

### Why Not WebSockets on Vercel?
Vercel runs Next.js API routes as **stateless serverless functions** that terminate after each HTTP response and do **not** support long-lived stateful WebSocket rooms (like Socket.IO or `ws`).

### Our Solution: Host-Authoritative WebRTC via PeerJS
- **Signaling**: Dynamic client-side `import('peerjs')` connects players through WebRTC signaling (defaults to PeerJS Cloud broker; configurable via `NEXT_PUBLIC_PEER_*` env vars).
- **Zero-Server-Latency DataChannels**: Once connected, game traffic flows **peer-to-peer** over WebRTC DataChannels directly between browsers.
- **Room Hosting**: Host opens peer ID `sp-room-<ROOM_CODE>`. Joining clients connect directly to that host.
- **Sync Cadence**:
  - **20 Hz State Snapshots** (unreliable/fast): `{ pos, yaw, pitch, speed, animState, weaponId, hp, armor, alive, hasBomb }`.
  - **Reliable Event Channel**: `fire`, `hit`, `kill`, `bomb_plant`, `bomb_defuse`, `smoke`, `flash`, `round_state`, `buy`, `chat`.
- **Client-Side Interpolation**: Remote character rigs lerp positions and slerp/lerp yaw & pitch between 20Hz snapshots for silky 60+ FPS visuals.
- **AI Bot Backfill**: Empty team slots automatically fill with tactical AI bots (`src/game/botAI.ts`) so Solo and 1v1/2v2 friend matches always play like a full 5v5.
- **Optional Room Registry**: `/api/rooms` lists active public hosted rooms in the lobby browser.

```mermaid
flowchart LR
    Lobby["Next.js Lobby (Vercel)"] -->|"GET/POST /api/rooms"| API["Vercel Serverless API"]
    Lobby -->|"GET/POST /api/leaderboard"| KV["Upstash / Vercel KV (or Memory Fallback)"]
    Host["Host Browser (PeerJS Host + AI Bots)"] <-->|"WebRTC DataChannel (20Hz)"| C1["Client Browser 1"]
    Host <-->|"WebRTC DataChannel (20Hz)"| C2["Client Browser 2"]
    Host -.->|"Match End ELO Submit"| API
```

---

## 4. Map Design: `de_dustline`

A balanced sandstone tactical arena (`64m × 76m`) with clear three-lane CS2 flow:

- **CT Spawn (North, `z = -28`)**: Elevated defensive base with fast rotation paths to A Site, B Site, and Mid.
- **T Spawn (South, `z = +28`)**: Breach staging area splitting into A Long (east), Mid Doors (center), and B Tunnels (west).
- **Site A (East, `x = +18, z = -12`)**: Open plaza with central stacked crate cluster, side ramp, and long sightline from A Long.
- **Site B (West, `x = -18, z = -12`)**: Tight enclosed compound with protective cover boxes and choke entrance from B Tunnel.
- **Mid Corridor (`x = 0`)**: Dual-wall sniper lane with center divider box enabling fast rotates and AWP duels.
- **Navigation Graph**: `BOT_WAYPOINTS` links spawns, mid, tunnels, long, and both bomb sites so bots execute coordinated pushes, flank rotates, and retakes.

---

## 5. Global Leaderboard & CS Rating (ELO) Persistence

Handled by `/api/leaderboard`:
- **Storage Strategy**:
  - Production with persistence: Set `KV_REST_API_URL` and `KV_REST_API_TOKEN` (Upstash Redis / Vercel KV).
  - Zero-config fallback: Automatically operates in-memory seeded with realistic veteran players (safe on Vercel's read-only serverless filesystem).
- **CS Rating Tiers**:
  - `< 4,000`: Silver
  - `4,000 – 6,999`: Gold Nova
  - `7,000 – 9,999`: Master Guardian
  - `10,000 – 13,999`: Legendary Eagle
  - `14,000+`: Global Elite
- **ELO Calculation**: Rewards match win (`+220` to `+360` scaled by K/D impact, ADR, and HS%), softens losses when individually performing well.

---

## 6. Match Script & Round Flow

1. **Lobby Deploy**: Player picks callsign, team (`CT` / `T`), match length (`MR6` or `MR12`), bot count, and mode (`Solo`, `Host`, or `Join`).
2. **Freeze Time (5s)**: Tactical callout banner displays (`"ROUND 1 — PISTOL ROUND"`). Player hits `B` to buy armor/utility/pistols.
3. **Live Execution**: Audio cues trigger footsteps, weapon fire, metallic headshot dinks, and tactical hitmarkers. Teammates & radar track positions live.
4. **Bomb Sequence**: If T plants on Site A/B (`E`), siren beep escalates from `1.0s` interval down to `0.15s` in the final 5 seconds.
5. **Victory / Defeat**: Match end banner summarizes K/D/A, HS%, ADR, and Damage. One click submits results to `/api/leaderboard` and navigates to the Global Leaderboard.

---

## 7. Vercel Deployment Guide

1. Push the `strike-protocol` folder to GitHub (or run from CLI inside `strike-protocol`).
2. Run:
   ```bash
   npx vercel --prod
   ```
3. *(Optional for persistent global leaderboard)* Add **Upstash Redis** or **Vercel KV** in the Vercel Dashboard Storage tab and copy `KV_REST_API_URL` + `KV_REST_API_TOKEN` into Environment Variables.
4. *(Optional for dedicated signaling)* Host a PeerJS server and set `NEXT_PUBLIC_PEER_HOST`, `NEXT_PUBLIC_PEER_PORT`, `NEXT_PUBLIC_PEER_PATH`.

---

## 8. File Structure

```text
strike-protocol/
├── DESIGN_PLAN.md              # This design & architecture plan
├── vercel.json                 # Vercel deployment configuration
├── .env.example                # Optional KV / PeerJS env variables
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Dark tactical root layout
│   │   ├── globals.css         # Tailwind v4 styles & HUD utilities
│   │   ├── page.tsx            # Lobby, room host/join, leaderboard preview
│   │   ├── play/page.tsx       # Fullscreen 3D shooter arena
│   │   ├── leaderboard/page.tsx# Full CS Rating Global Leaderboard
│   │   └── api/
│   │       ├── leaderboard/route.ts # GET/POST ELO leaderboard API
│   │       └── rooms/route.ts       # GET/POST public room registry
│   ├── components/
│   │   ├── GameCanvas.tsx      # WebGL mount, PointerLock overlay, controls
│   │   ├── HUD.tsx             # CS2 tactical HUD, crosshair, scope, killfeed
│   │   ├── Radar.tsx           # 2D canvas minimap with FOV & bomb
│   │   ├── BuyMenu.tsx         # B buy menu overlay
│   │   ├── Scoreboard.tsx      # TAB match scoreboard
│   │   ├── RoundBanner.tsx     # Round win/loss & match end summary
│   │   └── LeaderboardTable.tsx# Searchable tier-badged ELO table
│   ├── game/
│   │   ├── types.ts            # Shared types & network packet schemas
│   │   ├── weapons.ts          # Full CS2 weapon balance table
│   │   ├── mapData.ts          # de_dustline geometry, spawns, sites, waypoints
│   │   ├── sound.ts            # Procedural Web Audio synthesizer
│   │   ├── characterRig.ts     # 3D articulated humanoid + animation state machine
│   │   ├── viewModel.ts        # First-person animated weapon & arm rig
│   │   ├── botAI.ts            # Tactical bot navigation, combat, plant/defuse AI
│   │   ├── network.ts          # PeerJS WebRTC multiplayer manager
│   │   └── engine.ts           # Core Three.js engine, physics, combat, rounds
│   └── store/
│       └── gameStore.ts        # Zustand reactive HUD state bridge
```
