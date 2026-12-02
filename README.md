# Beacon & Brine

A single-screen 2D HTML5 Canvas strategy game set in coastal lighthouse machinery.

> *"Master the Lighthouse. Lift the Tides."*

## Concept

Navigate coastal lighthouse machinery by rotating Archimedes screw-pumps along beacon-prism assemblies. Lift water parcels into upper cisterns while managing optical refraction bands and periodic coastal wind hazards across a 10-level campaign.

## Technology Stack

- HTML5 & CSS3
- Vanilla JavaScript (ES Modules)
- HTML5 Canvas (`1000 × 600` logical resolution with aspect-ratio-preserving responsive scaling)
- Native keyboard and mouse input

## Project Structure

```text
2D-game-3/
├── index.html          # Application shell and 1000x600 Canvas mount
├── README.md           # Project overview and architecture notes
├── css/
│   └── style.css       # Responsive centering, framing, and coastal theme
└── js/
    ├── config.js       # Centralized constants, palette, and state definitions
    ├── main.js         # Entry point, lifecycle binding, and animation loop
    ├── game.js         # Authoritative game-state controller and update loop
    ├── renderer.js     # Canvas 2D rendering coordination
    └── input.js        # Mouse and keyboard input management with cleanup
```

## Architecture (Phase 01)

- **State Machine**: `MENU`, `PLAYING`, `PAUSED`, `LEVEL_COMPLETE`, and `GAME_OVER`.
- **Game Loop**: Single `requestAnimationFrame` loop with clamped delta-time updates and separated `update(dt)` / `render()` passes. Gameplay updates halt while `PAUSED`, `LEVEL_COMPLETE`, or `GAME_OVER`.
- **Input & Interaction**: Normalized logical-coordinate mouse tracking, `InteractionManager` hit-testing/selection, and `ScrewPump` mechanical rotation controls:
  - **Click** a screw-pump (or press `ArrowUp` / `ArrowDown`) to select it.
  - **Hold `D` / `ArrowRight`** (or hold the **CW** crank button) to rotate clockwise.
  - **Hold `A` / `ArrowLeft`** (or hold the **CCW** crank button) to rotate counterclockwise.
  - **Press `Space`** to toggle continuous rotation on the selected pump; **`C` / `Backspace`** to clear selection.
  - **Press `P` / `Escape`** to pause or resume.

## Running Locally

Because the project uses ES modules, serve the directory with any static HTTP server:

```bash
npx serve .
```

or

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in a modern browser.
