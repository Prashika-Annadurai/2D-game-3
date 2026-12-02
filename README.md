# Beacon & Brine

A single-screen 2D HTML5 Canvas strategy-puzzle game set inside coastal lighthouse machinery.

> *"Master the Lighthouse. Lift the Tides."*

## Game Overview

**Beacon & Brine** is a ten-level mechanical and optical puzzle-strategy game built with vanilla JavaScript, HTML5 Canvas (`1000 × 600` logical resolution), and CSS3.

Operate Archimedes screw-pumps to lift water parcels from lower intake basins into upper cisterns, align beacon prisms to relay the lighthouse beam across optical targets, and monitor periodic coastal wind gusts that push lightweight tokens across guarded and unguarded ledges.

## Requirements

- A modern web browser with HTML5 Canvas, ES Modules, and Web Audio API support.
- Python 3 (or any static HTTP file server such as `npx serve`) for local hosting.
- **No external game engines, frameworks, or build steps required.**

## Running the Game

Because the game uses native ES modules, serve the project over HTTP rather than opening `index.html` directly via `file://`:

1. Open PowerShell and navigate to the project directory:
   ```powershell
   cd C:\Users\Prasika\OneDrive\Desktop\2D-game-3
   ```
2. Start a local static HTTP server:
   ```powershell
   python -m http.server 8000
   ```
3. Open `http://localhost:8000/` in Chrome or another modern browser.

## Controls

### Main Menu & Campaign Selection
- **Start / Open Campaign**: Click `START GAME` or press `Enter` / `Space`.
- **Navigate Levels**: `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight` (or `W` / `A` / `S` / `D`), `Home` (Level 1), `End` (Level 10), or click a level card.
- **Play Selected Level**: Click an already-selected unlocked card, click `PLAY LEVEL`, or press `Enter` / `Space`.
- **Return to Menu**: Click `← MENU` or press `Esc` / `M`.

### Gameplay (`PLAYING`)
- **Select Pump or Prism**: Click a screw-pump or prism, or press `ArrowUp` / `ArrowDown` (`[` / `]`).
- **Clear Selection**: Press `C` or `Backspace`, or click empty space.
- **Rotate Screw-Pump**:
  - Hold `D` / `ArrowRight` (or hold the **CW ↻** crank button) to lift water clockwise.
  - Hold `A` / `ArrowLeft` (or hold the **↺ CCW** crank button) to reverse counterclockwise.
  - Press `Space` to toggle continuous rotation on the selected pump.
- **Align Beacon Prism**:
  - Hold `Q` / `E` (or `A` / `D`, `ArrowLeft` / `ArrowRight` when a prism is selected, or hold the **↺ Q** / **E ↻** buttons).
- **Audio Mute / Unmute**: Press `V` or click **🔊 MUTE / 🔇 MUTED** in the top HUD bar.
- **Controls & Accessibility Guide**: Press `H` / `F1` or click **? HELP** (`Esc` or click to close).
- **Pause / Resume**: Press `P` or `Esc`.
- **Restart Current Level**: Press `R`.

### Completion & Pause Overlays
- **Level Complete**: `N` / `Enter` / `Space` (Next Level), `R` (Replay), `L` (Campaign Select), `M` (Main Menu).
- **Campaign Complete (Level 10)**: `R` (Replay Level 10), `L` / `Enter` / `Space` (Campaign Select), `M` (Main Menu).
- **Paused / Game Over**: `P` / `Esc` (Resume from Pause), `R` (Restart/Retry), `L` (Campaign Select), `M` (Main Menu).

## Ten-Level Campaign

Progress is persisted automatically in `localStorage` (`beacon_and_brine_campaign_v1`):

1. **First Light** *(Introductory)* — Basic two-node Archimedes assembly and steady coastal breeze (`3` deliveries).
2. **The Storm Warning** *(Introductory)* — Stronger, more frequent eastbound wind gusts (`3` deliveries).
3. **Turning Tides** *(Standard)* — Asymmetric screw-pump speeds requiring paired coordination (`4` deliveries).
4. **Prism Passage** *(Standard)* — Three-prism optical relay alignment + water delivery (`3` deliveries, `3` lit prisms).
5. **Rising Reservoir** *(Standard)* — Higher water volume across dual intake basins (`5` deliveries).
6. **Fogbound Coast** *(Challenging)* — Westbound coastal gusts paired with two-prism beam alignment (`4` deliveries, `2` lit prisms).
7. **Unsteady Ledges** *(Challenging)* — Multiple exposed ledges and three tokens of varying mass (`4` deliveries).
8. **Twin Cisterns** *(Expert)* — Fill both upper cisterns to full capacity + optical alignment (`6` deliveries, `2` lit prisms).
9. **The Lighthouse Network** *(Expert)* — Combined three-prism relay, high-capacity cisterns, and strong westbound gusts (`6` deliveries, `3` lit prisms).
10. **Beacon & Brine** *(Master)* — Full high-pressure mastery challenge with gale winds, three exposed tokens, and three-prism alignment (`6` deliveries, `3` lit prisms).

## Features

- **Mechanical & Water Simulation**: Oriented Archimedes screw-pumps (`ScrewPump`) with intake capture, speed-proportional lifting, casing collision resolution, reverse discharge, and upper cistern storage (`Cistern`, `ObjectiveManager`).
- **Optical Refraction**: Deterministic ray-circle intersection (`OpticalSystem`, `BeaconPrism`) supporting multi-prism beam relays.
- **Coastal Wind & Token Hazards**: Deterministic `CALM → WARNING → GUST` cycles (`WindManager`) pushing mass-dependent tokens across guarded and unguarded ledges (`TokenManager`), with automatic respawn recovery.
- **Procedural Audio**: Web Audio API synthesizer (`AudioManager`) with autoplay-safe unlock, anti-overlap cooldowns, coastal ambience, and persistent mute state.
- **Visual Effects**: Bounded delta-time particle and ring pools (`EffectsManager`) for water splashes, mechanical sparks, prism shimmers, token bursts, and level completion.
- **Accessibility**: `prefers-reduced-motion` support, screen-reader `aria-live` status updates (`#sr-status`), non-color-alone HUD icons/labels, and an in-game Control Guide (`H`).

## Project Structure

```text
2D-game-3/
├── index.html                 # Application shell, 1000x600 Canvas, #sr-status region
├── README.md                  # Project documentation and controls reference
├── css/
│   └── style.css              # Responsive 1000:600 scaling, coastal theme, .sr-only
└── js/
    ├── config.js              # Centralized constants, palette, layouts, key bindings
    ├── main.js                # GameApp loop, lifecycle, reduced-motion, SR status
    ├── game.js                # Authoritative state controller and gameplay orchestration
    ├── renderer.js            # Canvas 2D rendering coordination
    ├── environment.js         # Layered coastal lighthouse backdrop and lighting
    ├── hud.js                 # Live HUD panels, wind pill, and contextual guidance
    ├── input.js               # Mouse/keyboard normalization and listener cleanup
    ├── interaction.js         # Reusable hit-testing and selection manager
    ├── screwPump.js           # Archimedes screw-pump mechanical model
    ├── waterParcel.js         # Water parcel simulation model
    ├── waterManager.js        # Intake capture, transport, casing collision, delivery
    ├── beaconPrism.js         # BeaconPrism and OpticalSystem ray tracer
    ├── cistern.js             # Upper cistern storage and intake detection
    ├── objectiveManager.js    # Delivery and optical prism objective tracking
    ├── windManager.js         # Deterministic periodic wind gust system
    ├── token.js               # Token physics, guarded/unguarded ledges, respawn
    ├── levelConfig.js         # Validated 10-level data configurations
    ├── campaignManager.js     # Unlock progression and versioned localStorage persistence
    ├── audioManager.js        # Procedural Web Audio SFX and ambience manager
    └── effectsManager.js      # Bounded delta-time particle and ring effects
```

## Testing

- **Automated Verification**: All 20 ES modules pass `node --check` syntax validation, and automated Node.js integration suites verify all 10 level configurations, end-to-end solvability (`Level 01`–`Level 10`), campaign progression, audio/VFX lifecycle, accessibility features, `1000 × 600` canvas dimensions, balanced `save()`/`restore()` calls, and listener cleanup.
- **Browser Testing**: Automated headless Chrome verification could not run in this environment because Chrome remote debugging (`DevToolsActivePort`) is unavailable. Manual browser verification can be performed by serving the folder via `python -m http.server 8000` and opening `http://localhost:8000/` in Chrome.
