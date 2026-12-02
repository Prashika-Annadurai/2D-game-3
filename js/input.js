import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';

const PREVENT_DEFAULT_KEYS = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'F1',
]);

/**
 * Manages mouse and keyboard input on the game canvas with safe
 * initialization, duplicate-listener prevention, and cleanup.
 */
export class InputManager {
  #canvas;
  #window;
  #initialized = false;
  #pointer = {
    x: CANVAS_WIDTH / 2,
    y: CANVAS_HEIGHT / 2,
    inside: false,
    down: false,
    moved: false,
  };
  #keysDown = new Set();
  #queuedKeys = [];
  #queuedKeyReleases = [];
  #queuedClicks = [];
  #queuedReleases = [];

  #onMouseMove;
  #onMouseDown;
  #onMouseUp;
  #onMouseLeave;
  #onKeyDown;
  #onKeyUp;
  #onWindowBlur;

  constructor(canvas, targetWindow = typeof window !== 'undefined' ? window : null) {
    this.#canvas = canvas;
    this.#window = targetWindow;

    this.#onMouseMove = (event) => this.#handleMouseMove(event);
    this.#onMouseDown = (event) => this.#handleMouseDown(event);
    this.#onMouseUp = (event) => this.#handleMouseUp(event);
    this.#onMouseLeave = () => {
      this.#pointer.inside = false;
      this.#pointer.down = false;
      this.#pointer.moved = false;
    };
    this.#onKeyDown = (event) => this.#handleKeyDown(event);
    this.#onKeyUp = (event) => this.#handleKeyUp(event);
    this.#onWindowBlur = () => this.#clearHeldState();
  }

  get isInitialized() {
    return this.#initialized;
  }

  get pointer() {
    return { ...this.#pointer };
  }

  get isPointerDown() {
    return this.#pointer.down;
  }

  init() {
    if (this.#initialized || !this.#canvas) {
      return false;
    }

    this.#canvas.addEventListener('mousemove', this.#onMouseMove);
    this.#canvas.addEventListener('mousedown', this.#onMouseDown);
    this.#canvas.addEventListener('mouseup', this.#onMouseUp);
    this.#canvas.addEventListener('mouseleave', this.#onMouseLeave);

    if (this.#window) {
      this.#window.addEventListener('keydown', this.#onKeyDown);
      this.#window.addEventListener('keyup', this.#onKeyUp);
      this.#window.addEventListener('blur', this.#onWindowBlur);
    }

    this.#initialized = true;
    return true;
  }

  destroy() {
    if (!this.#initialized) {
      return false;
    }

    if (this.#canvas) {
      this.#canvas.removeEventListener('mousemove', this.#onMouseMove);
      this.#canvas.removeEventListener('mousedown', this.#onMouseDown);
      this.#canvas.removeEventListener('mouseup', this.#onMouseUp);
      this.#canvas.removeEventListener('mouseleave', this.#onMouseLeave);
    }

    if (this.#window) {
      this.#window.removeEventListener('keydown', this.#onKeyDown);
      this.#window.removeEventListener('keyup', this.#onKeyUp);
      this.#window.removeEventListener('blur', this.#onWindowBlur);
    }

    this.#clearHeldState();
    this.clearTransientQueues();
    this.#initialized = false;
    return true;
  }

  isKeyDown(code) {
    return this.#keysDown.has(code);
  }

  consumePointerMoved() {
    const moved = this.#pointer.moved;
    this.#pointer.moved = false;
    return moved;
  }

  consumeClicks() {
    if (this.#queuedClicks.length === 0) {
      return [];
    }
    return this.#queuedClicks.splice(0, this.#queuedClicks.length);
  }

  consumeReleases() {
    if (this.#queuedReleases.length === 0) {
      return [];
    }
    return this.#queuedReleases.splice(0, this.#queuedReleases.length);
  }

  consumeKeys() {
    if (this.#queuedKeys.length === 0) {
      return [];
    }
    return this.#queuedKeys.splice(0, this.#queuedKeys.length);
  }

  consumeKeyReleases() {
    if (this.#queuedKeyReleases.length === 0) {
      return [];
    }
    return this.#queuedKeyReleases.splice(0, this.#queuedKeyReleases.length);
  }

  clearTransientQueues() {
    this.#queuedKeys.length = 0;
    this.#queuedKeyReleases.length = 0;
    this.#queuedClicks.length = 0;
    this.#queuedReleases.length = 0;
    this.#pointer.moved = false;
  }

  toLogicalPoint(clientX, clientY) {
    const rect = this.#canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return { x: 0, y: 0 };
    }
    const rawX = ((clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    const rawY = ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    return {
      x: Math.max(0, Math.min(CANVAS_WIDTH, rawX)),
      y: Math.max(0, Math.min(CANVAS_HEIGHT, rawY)),
    };
  }

  #handleMouseMove(event) {
    const point = this.toLogicalPoint(event.clientX, event.clientY);
    this.#pointer.x = point.x;
    this.#pointer.y = point.y;
    this.#pointer.inside = true;
    this.#pointer.moved = true;
  }

  #handleMouseDown(event) {
    if (event.button !== 0) {
      return;
    }
    const point = this.toLogicalPoint(event.clientX, event.clientY);
    this.#pointer.x = point.x;
    this.#pointer.y = point.y;
    this.#pointer.inside = true;
    this.#pointer.down = true;
    this.#queuedClicks.push({ x: point.x, y: point.y, button: event.button });
  }

  #handleMouseUp(event) {
    if (event.button !== 0) {
      return;
    }
    const point = this.toLogicalPoint(event.clientX, event.clientY);
    this.#pointer.x = point.x;
    this.#pointer.y = point.y;
    this.#pointer.down = false;
    this.#queuedReleases.push({ x: point.x, y: point.y, button: event.button });
  }

  #handleKeyDown(event) {
    if (PREVENT_DEFAULT_KEYS.has(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat && !this.#keysDown.has(event.code)) {
      this.#queuedKeys.push(event.code);
    }
    this.#keysDown.add(event.code);
  }

  #handleKeyUp(event) {
    if (this.#keysDown.delete(event.code)) {
      this.#queuedKeyReleases.push(event.code);
    }
  }

  #clearHeldState() {
    this.#keysDown.clear();
    this.#pointer.down = false;
    this.#pointer.moved = false;
  }
}
