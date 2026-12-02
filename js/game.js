import {
  GAME_STATES,
  KEY_BINDINGS,
  MAX_DELTA_TIME,
  MENU_LAYOUT,
  OPTICS_DEFAULTS,
  TOTAL_LEVELS,
} from './config.js';
import { BeaconPrism, OpticalSystem } from './beaconPrism.js';
import { Cistern } from './cistern.js';
import { InteractionManager, hitTestBounds } from './interaction.js';
import { ObjectiveManager } from './objectiveManager.js';
import { ScrewPump } from './screwPump.js';
import { Token, TokenManager } from './token.js';
import { WaterManager, getPumpTransportGeometry } from './waterManager.js';
import { WaterParcel } from './waterParcel.js';
import { WindManager } from './windManager.js';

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
      y: 275,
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
      y: 275,
      length: 190,
      radius: 26,
      tiltAngle: -0.46,
      speed: 3.6,
      enabled: true,
    }),
  ];
}

function createDemoPrisms() {
  return [
    new BeaconPrism({
      id: 'prism-alpha',
      label: 'PRISM ALPHA',
      x: 425,
      y: OPTICS_DEFAULTS.sourceY,
      angle: 0.28,
      enabled: true,
    }),
    new BeaconPrism({
      id: 'prism-beta',
      label: 'PRISM BETA',
      x: 745,
      y: OPTICS_DEFAULTS.sourceY,
      angle: Math.PI / 3,
      enabled: true,
    }),
  ];
}

function createDemoCisterns() {
  return [
    new Cistern({
      id: 'cistern-west',
      name: 'CISTERN A',
      x: 514,
      y: 214,
      width: 72,
      height: 64,
      capacity: 3,
    }),
    new Cistern({
      id: 'cistern-east',
      name: 'CISTERN B',
      x: 834,
      y: 214,
      width: 72,
      height: 64,
      capacity: 3,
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
  #optics = new OpticalSystem();
  #cisterns = [];
  #cisternsById = new Map();
  #objective = new ObjectiveManager({ requiredDeliveries: 3 });
  #windManager = new WindManager();
  #tokenManager = new TokenManager();
  #holdRotatingPumpId = null;
  #activePrismDirection = 0; // -1 | 0 | 1 for selected prism rotation
  #activePrismId = null;
  #hoveredCrank = null; // { targetId, direction: -1 | 1 } | null
  #interactionStatus =
    'Click a pump or prism to select. Pumps: A/D or Space • Prisms: Q/E or crank buttons.';

  constructor() {
    this.#initDemoMachinery();
    this.#initDemoWaterParcels();
    this.#initDemoTokens();
    this.#optics.traceBeam();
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

  get optics() {
    return this.#optics;
  }

  get prisms() {
    return this.#optics.getPrisms();
  }

  get cisterns() {
    return [...this.#cisterns];
  }

  get objective() {
    return this.#objective;
  }

  get windManager() {
    return this.#windManager;
  }

  get tokenManager() {
    return this.#tokenManager;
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

  getPrism(id) {
    return this.#optics.getPrism(id);
  }

  getCistern(id) {
    return this.#cisternsById.get(id) ?? null;
  }

  setState(nextState) {
    if (!VALID_STATES.has(nextState)) {
      throw new Error(`Invalid game state: ${String(nextState)}`);
    }
    if (nextState !== GAME_STATES.PLAYING && nextState !== GAME_STATES.PAUSED) {
      this.#interaction.reset();
      this.#syncSelection();
      this.#hoveredCrank = null;
      this.#holdRotatingPumpId = null;
      this.#activePrismDirection = 0;
      this.#activePrismId = null;
    }
    this.#state = nextState;
  }

  startGame() {
    this.#currentLevel = 1;
    this.restartCurrent();
  }

  restartCurrent() {
    this.#playTime = 0;
    this.#isStartHovered = false;
    this.#resetPumps();
    this.#waterManager.reset();
    this.#optics.reset();
    this.#resetCisterns();
    this.#objective.reset();
    this.#windManager.reset();
    this.#tokenManager.reset();
    this.#interaction.reset();
    this.#syncSelection();
    this.#hoveredCrank = null;
    this.#holdRotatingPumpId = null;
    this.#activePrismDirection = 0;
    this.#activePrismId = null;
    this.#interactionStatus =
      'Lift 3 water parcels into the upper cisterns. Pumps: A/D or Space • R: Reset';
    this.setState(GAME_STATES.PLAYING);
  }

  pause() {
    if (this.#state === GAME_STATES.PLAYING) {
      this.#stopHoldRotation();
      this.#activePrismDirection = 0;
      this.#activePrismId = null;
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
    this.#activePrismDirection = 0;
    this.#activePrismId = null;
    this.#hoveredCrank = null;
    this.#interaction.reset();
    this.#resetPumps();
    this.#waterManager.reset();
    this.#optics.reset();
    this.#resetCisterns();
    this.#objective.reset();
    this.#windManager.reset();
    this.#tokenManager.reset();
    this.setState(GAME_STATES.MENU);
  }

  resetSession() {
    this.#isStartHovered = false;
    this.#stopHoldRotation();
    this.#activePrismDirection = 0;
    this.#activePrismId = null;
    this.#hoveredCrank = null;
    this.#interaction.reset();
    this.#resetPumps();
    this.#waterManager.reset();
    this.#optics.reset();
    this.#resetCisterns();
    this.#objective.reset();
    this.#windManager.reset();
    this.#tokenManager.reset();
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

  #initDemoMachinery() {
    this.#pumps = createDemoPumps();
    this.#pumpsById.clear();
    this.#interaction.clear();
    this.#optics.clear();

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

    for (const prism of createDemoPrisms()) {
      this.#optics.addPrism(prism);
      this.#interaction.register({
        id: prism.id,
        label: prism.label,
        bounds: prism.getBounds(),
        priority: 2,
        enabled: prism.enabled,
      });
    }

    this.#cisterns = createDemoCisterns();
    this.#cisternsById.clear();
    for (const cistern of this.#cisterns) {
      this.#cisternsById.set(cistern.id, cistern);
    }
    this.#objective.setCisterns(this.#cisterns);
  }

  #resetCisterns() {
    for (const cistern of this.#cisterns) {
      cistern.reset();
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

  #initDemoTokens() {
    this.#tokenManager.clear();
    this.#tokenManager.setLedges([
      {
        id: 'ledge-guarded',
        x: 265,
        y: 112,
        width: 115,
        height: 14,
        guardLeft: true,
        guardRight: true,
        windExposure: 0.85,
      },
      {
        id: 'ledge-unguarded',
        x: 550,
        y: 112,
        width: 115,
        height: 14,
        guardLeft: false,
        guardRight: false,
        windExposure: 1.15,
      },
    ]);

    this.#tokenManager.addToken(
      new Token({
        id: 'token-guarded',
        label: 'T1',
        x: 285,
        y: 88,
        mass: 1.1,
      })
    );
    this.#tokenManager.addToken(
      new Token({
        id: 'token-unguarded',
        label: 'T2',
        x: 590,
        y: 88,
        mass: 0.75,
      })
    );
  }

  #resetPumps() {
    for (const pump of this.#pumps) {
      pump.reset();
    }
  }

  #syncSelection() {
    const selectedId = this.#interaction.selectedId;
    for (const pump of this.#pumps) {
      pump.setSelected(pump.id === selectedId);
    }
    for (const prism of this.#optics.getPrisms()) {
      prism.setSelected(prism.id === selectedId);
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
        return { targetId: pump.id, direction: -1 };
      }
      if (hitTestBounds(point, zones.cw)) {
        return { targetId: pump.id, direction: 1 };
      }
    }
    for (const prism of this.#optics.getPrisms()) {
      if (!prism.enabled) {
        continue;
      }
      const zones = prism.getControlZones();
      if (hitTestBounds(point, zones.ccw)) {
        return { targetId: prism.id, direction: -1 };
      }
      if (hitTestBounds(point, zones.cw)) {
        return { targetId: prism.id, direction: 1 };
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
      if (hasAnyKey(keys, KEY_BINDINGS.RESTART_LEVEL)) {
        this.restartCurrent();
        return;
      }

      this.#hoveredCrank = pointer.inside ? this.#findCrankHit(pointer) : null;

      const remainingClicks = [];
      for (const click of clicks) {
        const crankHit = this.#findCrankHit(click);
        if (crankHit) {
          this.#interaction.select(crankHit.targetId);
          this.#syncSelection();
        } else {
          remainingClicks.push(click);
        }
      }

      const events = this.#interaction.update(pointer, remainingClicks);
      if (events.length > 0) {
        this.#syncSelection();
        const lastEvt = events[events.length - 1];
        if (lastEvt.type === 'select') {
          const item = this.#interaction.getObject(lastEvt.targetId);
          this.#interactionStatus = `Selected: ${item?.label ?? lastEvt.targetId}`;
        } else if (lastEvt.type === 'deselect') {
          this.#stopHoldRotation();
          this.#interactionStatus = 'Selection cleared.';
        }
      }

      if (hasAnyKey(keys, KEY_BINDINGS.SELECT_PREV_PUMP)) {
        const target = this.#interaction.navigateSelection(-1);
        this.#syncSelection();
        if (target) {
          this.#interactionStatus = `Selected: ${target.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.SELECT_NEXT_PUMP)) {
        const target = this.#interaction.navigateSelection(1);
        this.#syncSelection();
        if (target) {
          this.#interactionStatus = `Selected: ${target.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.CLEAR_SELECTION)) {
        this.#stopHoldRotation();
        if (this.#interaction.clearSelection()) {
          this.#syncSelection();
          this.#interactionStatus = 'Selection cleared.';
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.CONFIRM_SELECTION)) {
        const hovered = this.#interaction.getHoveredObject();
        if (hovered && this.#interaction.select(hovered.id)) {
          this.#syncSelection();
          this.#interactionStatus = `Selected: ${hovered.label}`;
        }
      }

      this.#handlePumpRotationControls(input, keys);
      this.#handlePrismRotationControls(input);
      return;
    }

    if (this.#state === GAME_STATES.PAUSED) {
      if (hasAnyKey(keys, KEY_BINDINGS.PAUSE_TOGGLE)) {
        this.resume();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RESTART_LEVEL)) {
        this.restartCurrent();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
      return;
    }

    if (this.#state === GAME_STATES.LEVEL_COMPLETE) {
      if (
        hasAnyKey(keys, KEY_BINDINGS.RESTART_LEVEL) ||
        hasAnyKey(keys, KEY_BINDINGS.START_GAME)
      ) {
        this.restartCurrent();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
      return;
    }

    if (this.#state === GAME_STATES.GAME_OVER) {
      if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
    }
  }

  #handlePumpRotationControls(input, keys) {
    const selectedPump = this.getPump(this.#interaction.selectedId);

    if (input.isPointerDown && this.#hoveredCrank) {
      const crankPump = this.getPump(this.#hoveredCrank.targetId);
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

    if (this.#holdRotatingPumpId) {
      this.#stopHoldRotation();
    }

    if (hasAnyKey(keys, KEY_BINDINGS.TOGGLE_PUMP) && selectedPump) {
      if (selectedPump.enabled) {
        const running = selectedPump.toggleRotation(1);
        this.#interactionStatus = running
          ? `${selectedPump.label}: Continuous rotation ON`
          : `${selectedPump.label}: Stopped`;
      }
    }
  }

  #handlePrismRotationControls(input) {
    this.#activePrismDirection = 0;
    this.#activePrismId = null;

    if (input.isPointerDown && this.#hoveredCrank) {
      const crankPrism = this.getPrism(this.#hoveredCrank.targetId);
      if (crankPrism && crankPrism.enabled) {
        this.#activePrismId = crankPrism.id;
        this.#activePrismDirection = this.#hoveredCrank.direction;
        return;
      }
    }

    const selectedPrism = this.getPrism(this.#interaction.selectedId);
    if (!selectedPrism || !selectedPrism.enabled) {
      return;
    }

    const prismCw =
      isAnyKeyDown(input, KEY_BINDINGS.PRISM_ROTATE_CW) ||
      isAnyKeyDown(input, KEY_BINDINGS.ROTATE_CW);
    const prismCcw =
      isAnyKeyDown(input, KEY_BINDINGS.PRISM_ROTATE_CCW) ||
      isAnyKeyDown(input, KEY_BINDINGS.ROTATE_CCW);

    if (prismCw !== prismCcw) {
      this.#activePrismId = selectedPrism.id;
      this.#activePrismDirection = prismCw ? 1 : -1;
    }
  }

  #updateGameplay(dt) {
    for (const pump of this.#pumps) {
      pump.update(dt);
    }

    if (this.#activePrismId && this.#activePrismDirection !== 0) {
      const prism = this.getPrism(this.#activePrismId);
      if (prism && prism.enabled) {
        if (this.#activePrismDirection === 1) {
          prism.rotateClockwise(dt);
        } else {
          prism.rotateCounterclockwise(dt);
        }
        const deg = Math.round((prism.angle * 180) / Math.PI);
        this.#interactionStatus = `${prism.label}: Aligned ${deg}°`;
      }
    }

    this.#optics.traceBeam();
    this.#windManager.update(dt);

    const tokenEvents = this.#tokenManager.update(
      dt,
      this.#windManager.getState()
    );
    for (const evt of tokenEvents) {
      const token = this.#tokenManager.getToken(evt.tokenId);
      if (evt.type === 'fell') {
        this.#interactionStatus = `${token?.label ?? evt.tokenId} blown off unguarded ledge!`;
      } else if (evt.type === 'respawn') {
        this.#interactionStatus = `${token?.label ?? evt.tokenId} respawned on ledge.`;
      }
    }

    for (const cistern of this.#cisterns) {
      cistern.update(dt);
    }

    const deliveries = this.#waterManager.update(
      dt,
      this.#pumps,
      this.#cisterns
    );

    if (deliveries.length > 0) {
      const completed = this.#objective.syncFromCisterns();
      const progress = this.#objective.getProgress();
      const last = deliveries[deliveries.length - 1];
      const cistern = this.getCistern(last.cisternId);
      this.#interactionStatus = `Delivered to ${cistern?.name ?? last.cisternId} (${progress.delivered}/${progress.required})`;

      if (completed) {
        this.#stopHoldRotation();
        this.#activePrismDirection = 0;
        this.#activePrismId = null;
        this.setState(GAME_STATES.LEVEL_COMPLETE);
      }
    }
  }
}
