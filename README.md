# Strike Protocol

A **CS2 / Cyberpunk-inspired 3D multiplayer web tactical shooter** built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Three.js**, **Tailwind CSS v4**, **Zustand**, **Lucide Icons**, and **PeerJS (WebRTC)** — ready for zero-config deployment on **Vercel**.

---

## Key Features

### Map & Environment (`de_neon_district`)
- **Dual-Floor Cyberpunk Arena**: Two enterable multi-level buildings — **CYBER MART** (East) and **NEO-09** (West) — with walkable interior stair ramps, second-floor slabs, and open sniper windows overlooking Bomb Sites A, B, and Mid.
- **Tactical Layout & Natural Cover**: Bomb Sites A and B, holographic site floor pads, neon signage, industrial crates, perimeter walls, trees, and boulders.
- **Dynamic Day → Sunset → Night Cycle**: Matches begin in bright daytime and smoothly transition through dusk into night using a procedural shader sky dome and dynamic lighting rig.
- **Tactical Flashlight (`[T]`)**: Weapon-mounted `SpotLight` that toggles manually or activates automatically as darkness falls.

### Weapons, Skins & Dual-Hand POV
- **Procedural 3D Weapons**: Realistic beveled `ExtrudeGeometry` and `LatheGeometry` models (`Knife`, `USP-S`, `Glock-18`, `Desert Eagle`, `MP9`, `AK-47`, `M4A4`, `AWP`) with rails, optics, and flashlight modules.
- **6 Procedural PBR Weapon Skins**: `Asiimov`, `Hyper Neon`, `Fade`, `Crimson Web`, `Gold Arabesque`, and `Tactical Carbon` — selectable in the Buy Menu and Settings.
- **Translucent Futuristic Sniper Scope**: Clear cyan holographic reticle with mil-dot ticks, 4.0× optical lock readout, and precision spread reduction.
- **Articulated 5-Finger Dual-Hand Viewmodel**: Right hand wields firearms while the left hand holds a karambit knife for quick melee slashes (`[V]`) and dual weapon inspection (`[F]`).
- **Physics Utility Grenades**: Flashbang (directional whiteout), Smoke (volumetric occlusion puffs blocking bot line of sight), and HE Frag (explosion shockwave, light flash, sparks, and radial damage).

### CS Bomb & Defuse System
- Full Counter-Strike style **C4 bomb loop**: Terrorists plant inside Site A or B (`[E]`), Counter-Terrorists defuse (`[E]`).
- **CT Defuse Kit**: Purchasable in the Buy Menu — cuts defuse time from **`8.0s`** (no kit) down to **`4.0s`** (with kit).
- **Disarm Explosion VFX**: Explosive visual, particle, point-light, and camera-shake celebration on bomb disarm or detonation.

### Player Movement, Hit Feedback & HUD
- **Responsive CS2-Style Movement**: Horizontal velocity with snappy ground acceleration, counter-strafing friction, air-strafe momentum control, coyote time (`0.11s`), jump buffering (`0.12s`), smooth wall sliding, landing dip, and interpolated crouch eye height.
- **Synced Hit Detection**: Real-time local hitbox rig syncing paired with an analytical ray-vs-cylinder/capsule check (head/body/limb zones) so enemy shots reliably register on moving actors.
- **Blood-Loss Screen Effects**: Pulsing crimson border vignette scaled by recent damage and low HP, organic SVG blood-mist and edge splatter overlay, and a directional red hit-indicator arc pointing toward the attacker.
- **Working Dual-Layer Health Bars**: Both the **inside-screen hit health bar** (showing `-{dmg} HP` and armor) and the **bottom-left HP panel** feature live progress fills with a delayed crimson blood-drain trail.

### Intelligent Bot AI & Character Animations
- **Obstacle-Aware Navigation**: Cleared BFS waypoint graph across `de_neon_district` combined with **3-ray whisker obstacle avoidance** (`0°`, `±36°`), tree/rock repulsion, wall-safe combat strafing, and fast radial-probe stuck recovery.
- **CT Clear-Then-Defuse Logic**: When the bomb is planted, CT bots scan for living T enemies inside or near the site (`≤16.5m`). If enemies remain and `bombTimer > 5.5s`, CTs hunt and eliminate them first before defusing. Once clear (or on a clutch `< 5.5s` timer), the closest CT defuses while teammates crouch-hold outward cover angles.
- **T Pre-Plant Escort & Post-Plant Evasion/Ambush**: Non-carrier Ts escort the bomb carrier to the target site. After planting, Ts spread across site cover spots watching the bomb, reposition to evade closing CTs when low HP or outnumbered, and immediately ambush the bomb if a CT begins defusing or approaches within `6.5m`.
- **NPC Melee Combat**: Bots lunge and slash with knives at close range (`< 2.55m`) or when reloading/empty within `4.0m`.
- **Attacker Awareness**: Bots react to incoming damage and turn toward the attacker's position even when shot from behind or flanks.
- **Smooth Character Rig Animations**: Anatomical `LatheGeometry` operators with 5-finger hands, backward-bending knees, harmonic walk/run leg strides, dedicated **crouch-walk** animation, kneeling/plant poses, airborne jump knee tuck, hit flinch, reload motion, death ragdoll fall, and dynamic **3D melee slash** torso/arm animation.

### Multiplayer, UI & Leaderboard
- **Solo & WebRTC Multiplayer (`PeerJS`)**: Host or join rooms directly in the browser with no dedicated game server required. Supports **`0`-bot PvP rooms** with live CT/T team switching from the Pause Menu.
- **Buy Menu (`[B]`)**: Weapon SVG previews, stat bars, armor/helmet, CT Defuse Kit, utility grenades, and skin selector.
- **Pause (`[Esc]`) & Settings Menus**: Persistent `localStorage` settings for graphics quality, shadows, decals, particles, FOV, mouse sensitivity, crosshair color/size, FPS counter, and weapon skin.
- **Tactical Radar & Scoreboard (`[Tab]`)**: Live minimap showing sites, players, and bomb status, plus full K/D/A, HS%, damage, and ping table.
- **Leaderboard API (`/leaderboard`, `/api/leaderboard`, `/api/rooms`)**: Optional Upstash Redis / Vercel KV REST backing with automatic seeded in-memory fallback.

---

## Controls

| Key / Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| `Shift` | Silent Walk |
| `Ctrl` | Crouch |
| `Space` | Jump |
| `Mouse` | Aim |
| `Left Click` (`LMB`) | Fire / Throw Utility / Knife |
| `Right Click` (`RMB`) | ADS / Sniper Scope (4.0×) |
| `R` | Reload |
| `V` | Left-Hand Karambit Quick Slash |
| `F` | Dual-Hand Weapon Inspect |
| `T` | Toggle Tactical Flashlight |
| `E` (hold) | Plant / Defuse C4 |
| `B` | Open / Close Buy Menu |
| `1` – `6` / `Scroll` | Switch Weapon Slot |
| `Tab` (hold) | Scoreboard |
| `Esc` | Pause Menu / Close Overlay |

---

## Getting Started

```bash
cd strike-protocol
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Serve the production build |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run Next.js ESLint checks |

---

## Deploying to Vercel

1. Push the `strike-protocol` directory (or configure **Root Directory** to `strike-protocol` in Vercel project settings).
2. Deploy with default Next.js settings — no extra build configuration is needed (`vercel.json` is included).
3. *(Optional)* Add environment variables from `.env.example` for persistent leaderboards/rooms or a custom PeerJS signaling server:

```env
# Optional: Upstash Redis / Vercel KV REST API for persistent leaderboard & rooms
# Without these, the app gracefully falls back to a seeded in-memory store.
KV_REST_API_URL=
KV_REST_API_TOKEN=

# Optional: Custom PeerJS signaling server (defaults to PeerJS Cloud broker)
NEXT_PUBLIC_PEER_HOST=
NEXT_PUBLIC_PEER_PORT=
NEXT_PUBLIC_PEER_PATH=/
```

---

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── leaderboard/route.ts   # Persistent KV / in-memory leaderboard API
│   │   └── rooms/route.ts         # Room browser & registry API
│   ├── leaderboard/page.tsx       # Global leaderboard page
│   ├── play/page.tsx              # Active match page
│   ├── globals.css                # Tailwind v4 styles & HUD utilities
│   ├── layout.tsx                 # Root layout
│   └── page.tsx                   # Lobby (Solo / Host / Join, 0-bot PvP option)
├── components/
│   ├── BuyMenu.tsx                # Buy menu with previews, stats, kit & skins
│   ├── GameCanvas.tsx             # Three.js engine mount wrapper
│   ├── HUD.tsx                    # Scope, blood VFX, dual health bars, killfeed
│   ├── LeaderboardTable.tsx       # Sortable leaderboard table
│   ├── PauseMenu.tsx              # Pause overlay with live CT/T team switch
│   ├── Radar.tsx                  # Live tactical minimap
│   ├── RoundBanner.tsx            # Round start / win / bomb banners
│   ├── Scoreboard.tsx             # Tab match scoreboard
│   ├── SettingsModal.tsx          # Graphics, FOV, crosshair & skin settings
│   └── WeaponPreview.tsx          # Buy menu weapon preview graphic
├── game/
│   ├── botAI.ts                   # CT/T bomb-site AI, obstacle avoidance & melee
│   ├── characterRig.ts            # Anatomical operator rig & limb animations
│   ├── engine.ts                  # Main Three.js loop, physics, raycast & round logic
│   ├── handGeometry.ts            # Articulated 5-finger hand builder
│   ├── mapData.ts                 # de_neon_district boxes, ramps, trees, rocks, waypoints
│   ├── network.ts                 # PeerJS WebRTC multiplayer manager
│   ├── sound.ts                   # Web Audio procedural SFX synthesizer
│   ├── types.ts                   # Shared game & network types
│   ├── viewModel.ts               # Dual-hand POV (gun + left-hand karambit)
│   ├── weaponGeometry.ts          # Procedural 3D weapon geometry
│   ├── weaponSkins.ts             # 6 procedural PBR weapon skins
│   └── weapons.ts                 # Weapon stats, economy & slot definitions
└── store/
    ├── gameStore.ts               # Live HUD / match state (Zustand)
    └── settingsStore.ts           # Persisted user settings (localStorage)
```

---

## Documentation

- See [DESIGN_PLAN.md](./DESIGN_PLAN.md) for the initial architecture and design specification.
