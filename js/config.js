/**
 * Centralized configuration and constants for Beacon & Brine.
 */

export const CANVAS_WIDTH = 1000;
export const CANVAS_HEIGHT = 600;
export const ASPECT_RATIO = CANVAS_WIDTH / CANVAS_HEIGHT;

export const TOTAL_LEVELS = 10;

/** Maximum frame delta (in seconds) to prevent large simulation jumps on tab switch. */
export const MAX_DELTA_TIME = 0.05;

export const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
});

export const GAME_IDENTITY = Object.freeze({
  TITLE: 'BEACON & BRINE',
  SUBTITLE: 'Master the Lighthouse. Lift the Tides.',
  START_BUTTON_LABEL: 'START GAME',
});

export const PALETTE = Object.freeze({
  skyTop: '#071521',
  skyMid: '#0d2738',
  skyHorizon: '#163f4c',
  seaDeep: '#091f2c',
  seaSurface: '#123d48',
  seaFoam: '#79b2b8',
  brassDark: '#69491f',
  brassMid: '#b58438',
  brassBright: '#e8c174',
  copper: '#b86642',
  copperBright: '#d9845b',
  beaconCore: '#fff3c4',
  beaconGlow: 'rgba(255, 224, 140, 0.22)',
  prismCyan: 'rgba(130, 225, 232, 0.24)',
  textPrimary: '#f5ecd7',
  textSecondary: '#b4cbd3',
  textMuted: '#7894a0',
  panelBg: 'rgba(8, 23, 34, 0.84)',
  panelBorder: '#b58438',
});

export const FONTS = Object.freeze({
  display: 'Georgia, "Times New Roman", serif',
  ui: '"Segoe UI", system-ui, -apple-system, sans-serif',
  mono: '"Consolas", "Courier New", monospace',
});

export const MENU_LAYOUT = Object.freeze({
  startButton: Object.freeze({
    x: CANVAS_WIDTH / 2 - 130,
    y: 372,
    width: 260,
    height: 54,
  }),
});
