import {
  GAME_STATES,
  MAX_DELTA_TIME,
  MENU_LAYOUT,
  TOTAL_LEVELS,
} from './config.js';

const VALID_STATES = new Set(Object.values(GAME_STATES));

function isPointInRect(point, rect) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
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

  setState(nextState) {
    if (!VALID_STATES.has(nextState)) {
      throw new Error(`Invalid game state: ${String(nextState)}`);
    }
    this.#state = nextState;
  }

  startGame() {
    this.#currentLevel = 1;
    this.#playTime = 0;
    this.#isStartHovered = false;
    this.setState(GAME_STATES.PLAYING);
  }

  pause() {
    if (this.#state === GAME_STATES.PLAYING) {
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
    this.setState(GAME_STATES.MENU);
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
      const pressedStartKey = keys.some(
        (code) => code === 'Enter' || code === 'Space'
      );

      if (clickedStart || pressedStartKey) {
        this.startGame();
      }
      return;
    }

    this.#isStartHovered = false;

    if (this.#state === GAME_STATES.PLAYING) {
      if (keys.some((code) => code === 'KeyP' || code === 'Escape')) {
        this.pause();
      }
      return;
    }

    if (this.#state === GAME_STATES.PAUSED) {
      if (keys.some((code) => code === 'KeyP' || code === 'Escape')) {
        this.resume();
      } else if (keys.some((code) => code === 'KeyM')) {
        this.returnToMenu();
      }
      return;
    }

    if (
      this.#state === GAME_STATES.LEVEL_COMPLETE ||
      this.#state === GAME_STATES.GAME_OVER
    ) {
      if (keys.some((code) => code === 'KeyM')) {
        this.returnToMenu();
      }
    }
  }

  #updateGameplay(_dt) {
    // Integration point for Phase 02+ mechanical systems:
    // screw-pumps, water parcels, beacon-prism optics, and wind hazards.
  }
}
