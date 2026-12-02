import { PUMP_DEFAULTS } from './config.js';

const TAU = Math.PI * 2;

function normalizeAngle(radians) {
  const wrapped = radians % TAU;
  return wrapped < 0 ? wrapped + TAU : wrapped;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Reusable mechanical model for an Archimedes screw-pump.
 * Tracks angular position, velocity, direction, and operating state in radians,
 * decoupled from Canvas rendering.
 */
export class ScrewPump {
  #id;
  #label;
  #x;
  #y;
  #length;
  #radius;
  #tiltAngle;
  #minSpeed;
  #maxSpeed;
  #speed;
  #initialConfig;

  #angle;
  #direction;
  #isRotating;
  #enabled;
  #selected;

  constructor({
    id,
    label = id,
    x,
    y,
    length = PUMP_DEFAULTS.defaultLength,
    radius = PUMP_DEFAULTS.defaultRadius,
    tiltAngle = PUMP_DEFAULTS.defaultTiltAngle,
    angle = 0,
    speed = PUMP_DEFAULTS.defaultSpeed,
    minSpeed = PUMP_DEFAULTS.minSpeed,
    maxSpeed = PUMP_DEFAULTS.maxSpeed,
    direction = 0,
    isRotating = false,
    enabled = true,
    selected = false,
  }) {
    if (!id) {
      throw new Error('ScrewPump requires a unique id.');
    }

    this.#id = id;
    this.#label = label;
    this.#x = x;
    this.#y = y;
    this.#length = length;
    this.#radius = radius;
    this.#tiltAngle = tiltAngle;
    this.#minSpeed = Math.max(0.1, minSpeed);
    this.#maxSpeed = Math.max(this.#minSpeed, maxSpeed);
    this.#speed = clamp(speed, this.#minSpeed, this.#maxSpeed);

    this.#angle = normalizeAngle(angle);
    this.#enabled = Boolean(enabled);
    this.#selected = this.#enabled && Boolean(selected);
    this.#direction =
      direction === 1 || direction === -1 ? direction : 0;
    this.#isRotating =
      this.#enabled && Boolean(isRotating) && this.#direction !== 0;

    this.#initialConfig = Object.freeze({
      angle: this.#angle,
      speed: this.#speed,
      direction: this.#direction,
      isRotating: this.#isRotating,
      enabled: this.#enabled,
      selected: this.#selected,
    });
  }

  get id() {
    return this.#id;
  }

  get label() {
    return this.#label;
  }

  get x() {
    return this.#x;
  }

  get y() {
    return this.#y;
  }

  get length() {
    return this.#length;
  }

  get radius() {
    return this.#radius;
  }

  get tiltAngle() {
    return this.#tiltAngle;
  }

  get angle() {
    return this.#angle;
  }

  get direction() {
    return this.#direction;
  }

  get speed() {
    return this.#speed;
  }

  get minSpeed() {
    return this.#minSpeed;
  }

  get maxSpeed() {
    return this.#maxSpeed;
  }

  get isRotating() {
    return this.#isRotating;
  }

  get angularVelocity() {
    if (!this.#enabled || !this.#isRotating || this.#direction === 0) {
      return 0;
    }
    return this.#direction * this.#speed;
  }

  get enabled() {
    return this.#enabled;
  }

  get selected() {
    return this.#selected;
  }

  setSpeed(speed) {
    if (!Number.isFinite(speed)) {
      return false;
    }
    this.#speed = clamp(speed, this.#minSpeed, this.#maxSpeed);
    return true;
  }

  setEnabled(enabled) {
    this.#enabled = Boolean(enabled);
    if (!this.#enabled) {
      this.stop();
      this.#selected = false;
    }
    return this.#enabled;
  }

  setSelected(selected) {
    if (!this.#enabled) {
      this.#selected = false;
      return false;
    }
    this.#selected = Boolean(selected);
    return this.#selected;
  }

  rotateClockwise(speed) {
    if (!this.#enabled) {
      return false;
    }
    if (Number.isFinite(speed)) {
      this.setSpeed(speed);
    }
    this.#direction = 1;
    this.#isRotating = true;
    return true;
  }

  rotateCounterclockwise(speed) {
    if (!this.#enabled) {
      return false;
    }
    if (Number.isFinite(speed)) {
      this.setSpeed(speed);
    }
    this.#direction = -1;
    this.#isRotating = true;
    return true;
  }

  start(direction = this.#direction || 1) {
    if (!this.#enabled) {
      return false;
    }
    this.#direction = direction === -1 ? -1 : 1;
    this.#isRotating = true;
    return true;
  }

  stop() {
    this.#isRotating = false;
    this.#direction = 0;
  }

  toggleRotation(defaultDirection = 1) {
    if (!this.#enabled) {
      return false;
    }
    if (this.#isRotating) {
      this.stop();
      return false;
    }
    return this.start(defaultDirection);
  }

  update(dt) {
    if (
      !this.#enabled ||
      !this.#isRotating ||
      this.#direction === 0 ||
      !Number.isFinite(dt) ||
      dt <= 0
    ) {
      return;
    }

    this.#angle = normalizeAngle(this.#angle + this.angularVelocity * dt);
  }

  reset() {
    this.#angle = this.#initialConfig.angle;
    this.#speed = this.#initialConfig.speed;
    this.#direction = this.#initialConfig.direction;
    this.#isRotating = this.#initialConfig.isRotating;
    this.#enabled = this.#initialConfig.enabled;
    this.#selected = this.#initialConfig.selected;
  }

  getMechanicalState() {
    return {
      id: this.#id,
      angle: this.#angle,
      angularVelocity: this.angularVelocity,
      direction: this.#direction,
      speed: this.#speed,
      isRotating: this.#isRotating,
      enabled: this.#enabled,
      selected: this.#selected,
    };
  }

  getBounds() {
    const halfLen = this.#length / 2;
    const cos = Math.abs(Math.cos(this.#tiltAngle));
    const sin = Math.abs(Math.sin(this.#tiltAngle));
    const pad = 18;
    const halfW = halfLen * cos + this.#radius * sin + pad;
    const halfH = halfLen * sin + this.#radius * cos + pad;

    return {
      type: 'rect',
      x: this.#x - halfW,
      y: this.#y - halfH,
      width: halfW * 2,
      height: halfH * 2,
    };
  }

  /**
   * Returns logical-space rectangular hit zones for mouse CCW / CW crank controls
   * positioned cleanly below the pump assembly.
   */
  getControlZones() {
    const bounds = this.getBounds();
    const btnW = 54;
    const btnH = 26;
    const gap = 10;
    const totalW = btnW * 2 + gap;
    const startX = this.#x - totalW / 2;
    const y = bounds.y + bounds.height + 8;

    return {
      ccw: { type: 'rect', x: startX, y, width: btnW, height: btnH },
      cw: { type: 'rect', x: startX + btnW + gap, y, width: btnW, height: btnH },
    };
  }
}
