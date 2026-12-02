import {
  GAME_STATES,
  KEY_BINDINGS,
  MAX_DELTA_TIME,
  MENU_LAYOUT,
  TOTAL_LEVELS,
} from './config.js';
import { InteractionManager, hitTestBounds } from './interaction.js';
import { ScrewPump } from './screwPump.js';
import { WaterManager, getPumpTransportGeometry } from './waterManager.js';
import { WaterParcel } from './waterParcel.js';

const VALID_STATES = new Set(Object.values(GAME_STATES));

function isPointInRect(point, rect) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

function hasAnyKey(keys, bindings) {
  return keys.some((code) => bindings.includes(code));
}

function isAnyKeyDown(input, bindings) {
  return bindings.some((code) => input.isKeyDown(code));
}

function createDemoPumps() {
  return [
    new ScrewPump({
      id: 'pump-west',
      label: 'SCREW-PUMP A',
      x: 425,
      y: 255,
      length: 190,
      radius: 26,
      tiltAngle: -0.46,
      speed: 3.6,
      enabled: true,
    }),
    new ScrewPump({
      id: 'pump-east',
      label: 'SCREW-PUMP B',
      x: 745,
      y: 255,
      length: 190,
      radius: 26,
      tiltAngle: -0.46,
      speed: 3.6,
      enabled: true,
    }),
  ];
}

/**
 * Authoritative game-state controller and update orchestrator.
 */
export class Game {
  #state = GAME_STATES.MENU;
  #menuTime = 0;
  #playTime = 0;
  #currentLevel = 1;
  #isStartHovered = false;
  #interaction = new InteractionManager();
  #pumps = [];
  #pumpsById = new Map();
  #waterManager = new WaterManager();
  #holdRotatingPumpId = null;
  #hoveredCrank = null; // { pumpId, direction: -1 | 1 } | null
  #interactionStatus =
    'Click a screw-pump to select. Hold A/D, Left/Right, or crank buttons to rotate.';

  constructor() {
    this.#initDemoPumps();
    this.#initDemoWaterParcels();
  }

  get state() {
    return this.#state;
  }

  get menuTime() {
    return this.#menuTime;
  }

  get playTime() {
    return this.#playTime;
  }

  get currentLevel() {
    return this.#currentLevel;
  }

  get totalLevels() {
    return TOTAL_LEVELS;
  }

  get isStartHovered() {
    return this.#isStartHovered;
  }

  get interaction() {
    return this.#interaction;
  }

  get pumps() {
    return [...this.#pumps];
  }

  get waterManager() {
    return this.#waterManager;
  }

  get hoveredCrank() {
    return this.#hoveredCrank ? { ...this.#hoveredCrank } : null;
  }

  get interactionStatus() {
    return this.#interactionStatus;
  }

  getPump(id) {
    return this.#pumpsById.get(id) ?? null;
  }

  setState(nextState) {
    if (!VALID_STATES.has(nextState)) {
      throw new Error(`Invalid game state: ${String(nextState)}`);
    }
    if (nextState !== GAME_STATES.PLAYING && nextState !== GAME_STATES.PAUSED) {
      this.#interaction.reset();
      this.#syncPumpSelection();
      this.#hoveredCrank = null;
      this.#holdRotatingPumpId = null;
    }
    this.#state = nextState;
  }

  startGame() {
    this.#currentLevel = 1;
    this.#playTime = 0;
    this.#isStartHovered = false;
    this.#resetPumps();
    this.#waterManager.reset();
    this.#interaction.reset();
    this.#syncPumpSelection();
    this.#hoveredCrank = null;
    this.#holdRotatingPumpId = null;
    this.#interactionStatus =
      'Click a screw-pump to select. Hold A/D, Left/Right, or crank buttons to rotate.';
    this.setState(GAME_STATES.PLAYING);
  }

  pause() {
    if (this.#state === GAME_STATES.PLAYING) {
      this.#stopHoldRotation();
      this.#hoveredCrank = null;
      this.#interaction.update(null, []);
      this.setState(GAME_STATES.PAUSED);
      return true;
    }
    return false;
  }

  resume() {
    if (this.#state === GAME_STATES.PAUSED) {
      this.setState(GAME_STATES.PLAYING);
      return true;
    }
    return false;
  }

  togglePause() {
    if (this.#state === GAME_STATES.PLAYING) {
      return this.pause();
    }
    if (this.#state === GAME_STATES.PAUSED) {
      return this.resume();
    }
    return false;
  }

  returnToMenu() {
    this.#isStartHovered = false;
    this.#stopHoldRotation();
    this.#hoveredCrank = null;
    this.#interaction.reset();
    this.#resetPumps();
    this.#waterManager.reset();
    this.setState(GAME_STATES.MENU);
  }

  resetSession() {
    this.#isStartHovered = false;
    this.#stopHoldRotation();
    this.#hoveredCrank = null;
    this.#interaction.reset();
    this.#resetPumps();
    this.#waterManager.reset();
  }

  /**
   * Advances state-appropriate timers and processes discrete input actions.
   * Gameplay simulation is strictly halted when PAUSED, LEVEL_COMPLETE, or GAME_OVER.
   */
  update(rawDeltaTime, input) {
    const dt = Number.isFinite(rawDeltaTime)
      ? Math.max(0, Math.min(rawDeltaTime, MAX_DELTA_TIME))
      : 0;

    if (input) {
      this.#handleInput(input);
    }

    if (this.#state === GAME_STATES.MENU) {
      this.#menuTime += dt;
      return;
    }

    if (this.#state === GAME_STATES.PLAYING) {
      this.#playTime += dt;
      this.#updateGameplay(dt);
    }
  }

  #initDemoPumps() {
    this.#pumps = createDemoPumps();
    this.#pumpsById.clear();
    this.#interaction.clear();

    for (const pump of this.#pumps) {
      this.#pumpsById.set(pump.id, pump);
      this.#interaction.register({
        id: pump.id,
        label: pump.label,
        bounds: pump.getBounds(),
        priority: 1,
        enabled: pump.enabled,
      });
    }
  }

  #initDemoWaterParcels() {
    this.#waterManager.clear();
    for (const pump of this.#pumps) {
      const geom = getPumpTransportGeometry(pump);
      const offsets = [
        [-14, 10],
        [4, 16],
        [-28, 22],
      ];
      offsets.forEach(([ox, oy], index) => {
        this.#waterManager.addParcel(
          new WaterParcel({
            id: `${pump.id}-parcel-${index + 1}`,
            x: geom.intakeX + ox,
            y: geom.intakeY + oy,
          })
        );
      });
    }
  }

  #resetPumps() {
    for (const pump of this.#pumps) {
      pump.reset();
    }
  }

  #syncPumpSelection() {
    const selectedId = this.#interaction.selectedId;
    for (const pump of this.#pumps) {
      pump.setSelected(pump.id === selectedId);
    }
  }

  #stopHoldRotation() {
    if (this.#holdRotatingPumpId) {
      const pump = this.getPump(this.#holdRotatingPumpId);
      if (pump) {
        pump.stop();
      }
      this.#holdRotatingPumpId = null;
    }
  }

  #findCrankHit(point) {
    if (!point) {
      return null;
    }
    for (const pump of this.#pumps) {
      if (!pump.enabled) {
        continue;
      }
      const zones = pump.getControlZones();
      if (hitTestBounds(point, zones.ccw)) {
        return { pumpId: pump.id, direction: -1 };
      }
      if (hitTestBounds(point, zones.cw)) {
        return { pumpId: pump.id, direction: 1 };
      }
    }
    return null;
  }

  #handleInput(input) {
    const pointer = input.pointer;
    const clicks = input.consumeClicks();
    const keys = input.consumeKeys();

    if (this.#state === GAME_STATES.MENU) {
      this.#isStartHovered =
        pointer.inside && isPointInRect(pointer, MENU_LAYOUT.startButton);

      const clickedStart = clicks.some((click) =>
        isPointInRect(click, MENU_LAYOUT.startButton)
      );
      const pressedStartKey = hasAnyKey(keys, KEY_BINDINGS.START_GAME);

      if (clickedStart || pressedStartKey) {
        this.startGame();
      }
      return;
    }

    this.#isStartHovered = false;

    if (this.#state === GAME_STATES.PLAYING) {
      if (hasAnyKey(keys, KEY_BINDINGS.PAUSE_TOGGLE)) {
        this.pause();
        return;
      }

      this.#hoveredCrank = pointer.inside ? this.#findCrankHit(pointer) : null;

      // Check if any click landed on a crank button first
      const remainingClicks = [];
      for (const click of clicks) {
        const crankHit = this.#findCrankHit(click);
        if (crankHit) {
          this.#interaction.select(crankHit.pumpId);
          this.#syncPumpSelection();
        } else {
          remainingClicks.push(click);
        }
      }

      const events = this.#interaction.update(pointer, remainingClicks);
      if (events.length > 0) {
        this.#syncPumpSelection();
        const lastEvt = events[events.length - 1];
        if (lastEvt.type === 'select') {
          const pump = this.getPump(lastEvt.targetId);
          this.#interactionStatus = `Selected: ${pump?.label ?? lastEvt.targetId}`;
        } else if (lastEvt.type === 'deselect') {
          this.#stopHoldRotation();
          this.#interactionStatus = 'Selection cleared.';
        }
      }

      // Keyboard pump selection navigation
      if (hasAnyKey(keys, KEY_BINDINGS.SELECT_PREV_PUMP)) {
        const target = this.#interaction.navigateSelection(-1);
        this.#syncPumpSelection();
        if (target) {
          this.#interactionStatus = `Selected: ${target.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.SELECT_NEXT_PUMP)) {
        const target = this.#interaction.navigateSelection(1);
        this.#syncPumpSelection();
        if (target) {
          this.#interactionStatus = `Selected: ${target.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.CLEAR_SELECTION)) {
        this.#stopHoldRotation();
        if (this.#interaction.clearSelection()) {
          this.#syncPumpSelection();
          this.#interactionStatus = 'Selection cleared.';
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.CONFIRM_SELECTION)) {
        const hovered = this.#interaction.getHoveredObject();
        if (hovered && this.#interaction.select(hovered.id)) {
          this.#syncPumpSelection();
          this.#interactionStatus = `Selected: ${hovered.label}`;
        }
      }

      // Continuous rotation controls (mouse crank hold or keyboard A/D, Left/Right)
      this.#handlePumpRotationControls(input, keys);
      return;
    }

    if (this.#state === GAME_STATES.PAUSED) {
      if (hasAnyKey(keys, KEY_BINDINGS.PAUSE_TOGGLE)) {
        this.resume();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
      return;
    }

    if (
      this.#state === GAME_STATES.LEVEL_COMPLETE ||
      this.#state === GAME_STATES.GAME_OVER
    ) {
      if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
    }
  }

  #handlePumpRotationControls(input, keys) {
    const selectedPump = this.getPump(this.#interaction.selectedId);

    // 1. Mouse crank hold takes priority when pointer is down over a crank zone
    if (input.isPointerDown && this.#hoveredCrank) {
      const crankPump = this.getPump(this.#hoveredCrank.pumpId);
      if (crankPump && crankPump.enabled) {
        if (
          this.#holdRotatingPumpId &&
          this.#holdRotatingPumpId !== crankPump.id
        ) {
          this.#stopHoldRotation();
        }
        if (this.#hoveredCrank.direction === 1) {
          crankPump.rotateClockwise();
        } else {
          crankPump.rotateCounterclockwise();
        }
        this.#holdRotatingPumpId = crankPump.id;
        this.#interactionStatus = `${crankPump.label}: Rotating ${this.#hoveredCrank.direction === 1 ? 'CW' : 'CCW'}`;
        return;
      }
    }

    // 2. Keyboard hold controls (A/ArrowLeft = CCW, D/ArrowRight = CW)
    const cwHeld = isAnyKeyDown(input, KEY_BINDINGS.ROTATE_CW);
    const ccwHeld = isAnyKeyDown(input, KEY_BINDINGS.ROTATE_CCW);

    if (selectedPump && selectedPump.enabled && cwHeld !== ccwHeld) {
      if (
        this.#holdRotatingPumpId &&
        this.#holdRotatingPumpId !== selectedPump.id
      ) {
        this.#stopHoldRotation();
      }
      if (cwHeld) {
        selectedPump.rotateClockwise();
        this.#interactionStatus = `${selectedPump.label}: Rotating CW`;
      } else {
        selectedPump.rotateCounterclockwise();
        this.#interactionStatus = `${selectedPump.label}: Rotating CCW`;
      }
      this.#holdRotatingPumpId = selectedPump.id;
      return;
    }

    // Stop hold-driven rotation as soon as held controls are released
    if (this.#holdRotatingPumpId) {
      this.#stopHoldRotation();
    }

    // 3. Spacebar toggles continuous rotation on the selected pump
    if (hasAnyKey(keys, KEY_BINDINGS.TOGGLE_PUMP) && selectedPump) {
      if (selectedPump.enabled) {
        const running = selectedPump.toggleRotation(1);
        this.#interactionStatus = running
          ? `${selectedPump.label}: Continuous rotation ON`
          : `${selectedPump.label}: Stopped`;
      }
    }
  }

  #updateGameplay(dt) {
    for (const pump of this.#pumps) {
      pump.update(dt);
    }
    this.#waterManager.update(dt, this.#pumps);
  }
}
