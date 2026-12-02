import { Game } from './game.js';
import { InputManager } from './input.js';
import { Renderer } from './renderer.js';

/**
 * Application controller managing the single requestAnimationFrame loop,
 * window lifecycle listeners, and clean teardown.
 */
export class GameApp {
  #canvas;
  #window;
  #document;
  #game;
  #renderer;
  #input;
  #rafId = null;
  #lastTimestamp = null;
  #running = false;
  #lifecycleBound = false;

  #onResize;
  #onVisibilityChange;
  #onBeforeUnload;
  #lastAnnouncedKey = '';

  constructor({
    canvas,
    targetWindow = typeof window !== 'undefined' ? window : null,
    targetDocument = typeof document !== 'undefined' ? document : null,
    storage,
  }) {
    this.#canvas = canvas;
    this.#window = targetWindow;
    this.#document = targetDocument;

    this.#game = new Game({ storage });
    if (this.#window?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      this.#game.setReducedMotion(true);
    }
    this.#renderer = new Renderer(canvas);
    this.#input = new InputManager(canvas, targetWindow);

    this.#onResize = () => this.#renderer.handleResize();
    this.#onVisibilityChange = () => {
      if (this.#document && this.#document.hidden) {
        this.#game.pause();
        this.#input.clearTransientQueues();
        this.#lastTimestamp = null;
      }
    };
    this.#onBeforeUnload = () => this.destroy();
  }

  get game() {
    return this.#game;
  }

  get renderer() {
    return this.#renderer;
  }

  get input() {
    return this.#input;
  }

  get isRunning() {
    return this.#running;
  }

  start() {
    if (this.#running) {
      return false;
    }

    this.#input.init();
    this.#bindLifecycle();
    this.#renderer.handleResize();

    this.#running = true;
    this.#lastTimestamp = null;
    this.#scheduleNextFrame();
    return true;
  }

  stop() {
    if (!this.#running && this.#rafId === null) {
      return false;
    }

    this.#running = false;
    if (this.#rafId !== null && this.#window?.cancelAnimationFrame) {
      this.#window.cancelAnimationFrame(this.#rafId);
    }
    this.#rafId = null;
    this.#lastTimestamp = null;
    return true;
  }

  destroy() {
    this.stop();
    this.#game.resetSession();
    this.#input.destroy();
    this.#unbindLifecycle();
  }

  #scheduleNextFrame() {
    if (!this.#running || !this.#window?.requestAnimationFrame) {
      return;
    }
    this.#rafId = this.#window.requestAnimationFrame((timestamp) =>
      this.#frame(timestamp)
    );
  }

  #frame(timestamp) {
    if (!this.#running) {
      return;
    }

    const dt =
      this.#lastTimestamp === null ? 0 : (timestamp - this.#lastTimestamp) / 1000;
    this.#lastTimestamp = timestamp;

    this.#game.update(dt, this.#input);
    this.#renderer.render(this.#game);
    this.#syncAccessibleStatus();

    this.#scheduleNextFrame();
  }

  #syncAccessibleStatus() {
    const el = this.#document?.getElementById?.('sr-status');
    if (!el) {
      return;
    }
    const key = `${this.#game.state}:${this.#game.currentLevel}`;
    if (key === this.#lastAnnouncedKey) {
      return;
    }
    this.#lastAnnouncedKey = key;
    el.textContent = `Beacon and Brine: ${this.#game.state}, Level ${this.#game.currentLevel} ${this.#game.currentLevelName}`;
  }

  #bindLifecycle() {
    if (this.#lifecycleBound) {
      return;
    }
    if (this.#window) {
      this.#window.addEventListener('resize', this.#onResize);
      this.#window.addEventListener('beforeunload', this.#onBeforeUnload);
    }
    if (this.#document) {
      this.#document.addEventListener('visibilitychange', this.#onVisibilityChange);
    }
    this.#lifecycleBound = true;
  }

  #unbindLifecycle() {
    if (!this.#lifecycleBound) {
      return;
    }
    if (this.#window) {
      this.#window.removeEventListener('resize', this.#onResize);
      this.#window.removeEventListener('beforeunload', this.#onBeforeUnload);
    }
    if (this.#document) {
      this.#document.removeEventListener('visibilitychange', this.#onVisibilityChange);
    }
    this.#lifecycleBound = false;
  }
}

export function bootstrap() {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Canvas element #game-canvas not found.');
  }
  const app = new GameApp({ canvas });
  app.start();
  return app;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => bootstrap(), { once: true });
  } else {
    bootstrap();
  }
}
