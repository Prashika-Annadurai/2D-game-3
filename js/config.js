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
  CAMPAIGN_SELECT: 'CAMPAIGN_SELECT',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  CAMPAIGN_COMPLETE: 'CAMPAIGN_COMPLETE',
  GAME_OVER: 'GAME_OVER',
});

export const CAMPAIGN_STORAGE_KEY = 'beacon_and_brine_campaign_v1';
export const CAMPAIGN_STORAGE_VERSION = 1;

export const CAMPAIGN_LAYOUT = Object.freeze({
  cols: 5,
  rows: 2,
  startX: 46,
  startY: 98,
  cardWidth: 170,
  cardHeight: 196,
  gapX: 14,
  gapY: 16,
  backButton: Object.freeze({ x: 32, y: 20, width: 116, height: 34 }),
  playButton: Object.freeze({ x: 794, y: 534, width: 160, height: 40 }),
});

export const HUD_LAYOUT = Object.freeze({
  muteButton: Object.freeze({ x: 822, y: 10, width: 76, height: 28 }),
  helpButton: Object.freeze({ x: 904, y: 10, width: 78, height: 28 }),
});

export const INTERACTION_STATES = Object.freeze({
  NORMAL: 'NORMAL',
  HOVERED: 'HOVERED',
  SELECTED: 'SELECTED',
  DISABLED: 'DISABLED',
});

export const KEY_BINDINGS = Object.freeze({
  START_GAME: Object.freeze(['Enter', 'Space']),
  PAUSE_TOGGLE: Object.freeze(['KeyP', 'Escape']),
  RETURN_TO_MENU: Object.freeze(['KeyM']),
  ROTATE_CW: Object.freeze(['ArrowRight', 'KeyD']),
  ROTATE_CCW: Object.freeze(['ArrowLeft', 'KeyA']),
  TOGGLE_PUMP: Object.freeze(['Space']),
  SELECT_PREV_PUMP: Object.freeze(['ArrowUp', 'BracketLeft']),
  SELECT_NEXT_PUMP: Object.freeze(['ArrowDown', 'BracketRight']),
  PRISM_ROTATE_CCW: Object.freeze(['KeyQ']),
  PRISM_ROTATE_CW: Object.freeze(['KeyE']),
  CONFIRM_SELECTION: Object.freeze(['Enter']),
  CLEAR_SELECTION: Object.freeze(['KeyC', 'Backspace']),
  RESTART_LEVEL: Object.freeze(['KeyR']),
  NEXT_LEVEL: Object.freeze(['KeyN']),
  OPEN_CAMPAIGN: Object.freeze(['KeyL']),
  MUTE_TOGGLE: Object.freeze(['KeyV']),
  HELP_TOGGLE: Object.freeze(['KeyH', 'F1']),
});

export const PUMP_DEFAULTS = Object.freeze({
  minSpeed: 1.0,
  maxSpeed: 8.0,
  defaultSpeed: 3.6,
  defaultLength: 190,
  defaultRadius: 26,
  defaultTiltAngle: -0.46,
});

export const WATER_PARCEL_STATES = Object.freeze({
  STATIONARY: 'STATIONARY',
  CAPTURED: 'CAPTURED',
  TRANSPORTING: 'TRANSPORTING',
  DISCHARGED: 'DISCHARGED',
});

export const WATER_DEFAULTS = Object.freeze({
  defaultRadius: 9,
  intakeCaptureRadius: 34,
  transportPitchFactor: 18,
  maxTransportSpeed: 160,
  dischargeGravity: 140,
  demoBasinY: 348,
  windDriftFactor: 0,
  maxHorizontalSpeed: 240,
  maxVerticalSpeed: 420,
});

export const CISTERN_DEFAULTS = Object.freeze({
  defaultWidth: 72,
  defaultHeight: 64,
  defaultCapacity: 3,
  intakePaddingX: 8,
  intakeHeight: 34,
  deliveryFlashDuration: 0.65,
});

export const BASIN_DEFAULTS = Object.freeze({
  defaultWidth: 76,
  defaultHeight: 48,
  defaultCapacity: 3,
  intakePaddingX: 6,
  intakeHeight: 28,
  supplyCooldown: 0.45,
  flashDuration: 0.45,
});

export const WIND_PHASES = Object.freeze({
  CALM: 'CALM',
  WARNING: 'WARNING',
  GUST: 'GUST',
});

export const WIND_DEFAULTS = Object.freeze({
  direction: 1,
  calmDuration: 3.5,
  warningDuration: 1.5,
  gustDuration: 2.5,
  maxStrength: 180,
  rampTime: 0.45,
});

export const TOKEN_DEFAULTS = Object.freeze({
  defaultWidth: 24,
  defaultHeight: 24,
  defaultMass: 1.0,
  defaultWindResistance: 1.0,
  gravity: 480,
  friction: 55,
  fallOutY: 620,
  respawnDelay: 1.8,
});

export const AUDIO_DEFAULTS = Object.freeze({
  masterVolume: 0.45,
  ambienceVolume: 0.14,
});

export const EFFECTS_DEFAULTS = Object.freeze({
  maxParticles: 180,
  maxRings: 24,
});

export const GAME_IDENTITY = Object.freeze({
  TITLE: 'BEACON & BRINE',
  SUBTITLE: 'Master the Lighthouse. Lift the Tides.',
  START_BUTTON_LABEL: 'START GAME',
});

export const PALETTE = Object.freeze({
  skyTop: '#06121d',
  skyMid: '#0d2638',
  skyHorizon: '#194854',
  duskGlow: '#325359',
  seaDeep: '#071b27',
  seaMid: '#0e303d',
  seaSurface: '#154652',
  seaFoam: '#79b2b8',
  cliffDark: '#0b1b26',
  cliffMid: '#132a38',
  cliffHighlight: '#213f4f',
  stoneDark: '#1c323f',
  stoneMid: '#2a4654',
  stoneLight: '#3c5d6b',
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

export const ENVIRONMENT_LAYOUT = Object.freeze({
  horizonY: 408,
  lighthouse: Object.freeze({
    baseX: 142,
    baseY: 368,
    topY: 168,
    lanternCenterY: 148,
    baseHalfWidth: 30,
    topHalfWidth: 19,
  }),
  playfieldBounds: Object.freeze({
    x: 245,
    y: 74,
    width: 715,
    height: 396,
  }),
});

export const OPTICS_DEFAULTS = Object.freeze({
  sourceX: ENVIRONMENT_LAYOUT.lighthouse.baseX,
  sourceY: ENVIRONMENT_LAYOUT.lighthouse.lanternCenterY,
  defaultBeamAngle: 0,
  prismRadius: 26,
  rotationSpeed: 1.8,
  maxBounces: 6,
});

export const RECEIVER_DEFAULTS = Object.freeze({
  defaultRadius: 20,
});

export const MECHANISM_LINK_TYPES = Object.freeze({
  SCREW_PUMP: 'screwPump',
  INTERMEDIATE_BASIN: 'intermediateBasin',
  CISTERN: 'cistern',
});

export const ACTIVATION_BEHAVIOURS = Object.freeze({
  ENABLE_WHEN_LIT: 'enableWhenLit',
  DISABLE_WHEN_LIT: 'disableWhenLit',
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
