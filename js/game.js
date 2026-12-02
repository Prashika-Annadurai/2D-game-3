import {
  ENVIRONMENT_LAYOUT,
  GAME_STATES,
  KEY_BINDINGS,
  MAX_DELTA_TIME,
  MENU_LAYOUT,
  TOTAL_LEVELS,
} from './config.js';
import { InteractionManager } from './interaction.js';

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

function createDemoInteractables() {
  const bay = ENVIRONMENT_LAYOUT.playfieldBounds;
  const cardW = 148;
  const cardH = 92;
  const startX = bay.x + 36;
  const rowY = bay.y + 136;
  const gap = 24;

  return [
    {
      id: 'demo-node-1',
      label: 'TEST NODE A',
      subtitle: 'Interactable',
      bounds: { type: 'rect', x: startX, y: rowY, width: cardW, height: cardH },
      priority: 1,
      enabled: true,
    },
    {
      id: 'demo-node-2',
      label: 'TEST NODE B',
      subtitle: 'Interactable',
      bounds: {
        type: 'rect',
        x: startX + (cardW + gap),
        y: rowY,
        width: cardW,
        height: cardH,
      },
      priority: 1,
      enabled: true,
    },
    {
      id: 'demo-node-3',
      label: 'TEST NODE C',
      subtitle: 'Interactable',
      bounds: {
        type: 'rect',
        x: startX + (cardW + gap) * 2,
        y: rowY,
        width: cardW,
        height: cardH,
      },
      priority: 1,
      enabled: true,
    },
    {
      id: 'demo-node-locked',
      label: 'LOCKED NODE',
      subtitle: 'Disabled',
      bounds: {
        type: 'rect',
        x: startX + (cardW + gap) * 3,
        y: rowY,
        width: cardW,
        height: cardH,
      },
      priority: 1,
      enabled: false,
    },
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
  #interactionStatus = 'Hover or click a test node, or use Arrow keys to navigate.';

  constructor() {
    this.#registerDemoTargets();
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

  get interactionStatus() {
    return this.#interactionStatus;
  }

  setState(nextState) {
    if (!VALID_STATES.has(nextState)) {
      throw new Error(`Invalid game state: ${String(nextState)}`);
    }
    if (nextState !== GAME_STATES.PLAYING && nextState !== GAME_STATES.PAUSED) {
      this.#interaction.reset();
    }
    this.#state = nextState;
  }

  startGame() {
    this.#currentLevel = 1;
    this.#playTime = 0;
    this.#isStartHovered = false;
    this.#interaction.reset();
    this.#interactionStatus =
      'Hover or click a test node, or use Arrow keys to navigate.';
    this.setState(GAME_STATES.PLAYING);
  }

  pause() {
    if (this.#state === GAME_STATES.PLAYING) {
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
    this.#interaction.reset();
    this.setState(GAME_STATES.MENU);
  }

  resetSession() {
    this.#isStartHovered = false;
    this.#interaction.reset();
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

  #registerDemoTargets() {
    for (const target of createDemoInteractables()) {
      this.#interaction.register(target);
    }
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

      const events = this.#interaction.update(pointer, clicks);
      for (const evt of events) {
        if (evt.type === 'select') {
          const item = this.#interaction.getObject(evt.targetId);
          this.#interactionStatus = `Selected: ${item?.label ?? evt.targetId}`;
        } else if (evt.type === 'deselect') {
          this.#interactionStatus = 'Selection cleared.';
        }
      }

      if (hasAnyKey(keys, KEY_BINDINGS.NAV_PREV)) {
        const target = this.#interaction.navigateSelection(-1);
        if (target) {
          this.#interactionStatus = `Selected via keyboard: ${target.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.NAV_NEXT)) {
        const target = this.#interaction.navigateSelection(1);
        if (target) {
          this.#interactionStatus = `Selected via keyboard: ${target.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.CONFIRM_SELECTION)) {
        const hovered = this.#interaction.getHoveredObject();
        const selected = this.#interaction.getSelectedObject();
        if (hovered && hovered.id !== selected?.id) {
          this.#interaction.select(hovered.id);
          this.#interactionStatus = `Confirmed: ${hovered.label}`;
        } else if (selected) {
          this.#interactionStatus = `Confirmed: ${selected.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.CLEAR_SELECTION)) {
        if (this.#interaction.clearSelection()) {
          this.#interactionStatus = 'Selection cleared.';
        }
      }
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

  #updateGameplay(_dt) {
    // Integration point for Phase 04+ mechanical systems:
    // screw-pumps, water parcels, beacon-prism optics, and wind hazards.
  }
}
