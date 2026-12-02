import { CISTERN_DEFAULTS } from './config.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function circleIntersectsRect(cx, cy, radius, rect) {
  const closestX = clamp(cx, rect.x, rect.x + rect.width);
  const closestY = clamp(cy, rect.y, rect.y + rect.height);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Reusable upper cistern model that receives and stores delivered water parcels.
 * Independent of Canvas rendering.
 */
export class Cistern {
  #id;
  #name;
  #x;
  #y;
  #width;
  #height;
  #capacity;
  #storedCount = 0;
  #enabled;
  #deliveredIds = new Set();
  #deliveryFlashTimer = 0;
  #initialEnabled;

  constructor({
    id,
    name = id,
    x,
    y,
    width = CISTERN_DEFAULTS.defaultWidth,
    height = CISTERN_DEFAULTS.defaultHeight,
    capacity = CISTERN_DEFAULTS.defaultCapacity,
    enabled = true,
  }) {
    if (!id) {
      throw new Error('Cistern requires a unique id.');
    }

    this.#id = id;
    this.#name = name;
    this.#x = x;
    this.#y = y;
    this.#width = Math.max(24, width);
    this.#height = Math.max(24, height);
    this.#capacity = Math.max(1, Math.floor(capacity));
    this.#enabled = Boolean(enabled);
    this.#initialEnabled = this.#enabled;
  }

  get id() {
    return this.#id;
  }

  get name() {
    return this.#name;
  }

  get x() {
    return this.#x;
  }

  get y() {
    return this.#y;
  }

  get width() {
    return this.#width;
  }

  get height() {
    return this.#height;
  }

  get capacity() {
    return this.#capacity;
  }

  get storedCount() {
    return this.#storedCount;
  }

  get enabled() {
    return this.#enabled;
  }

  get isFull() {
    return this.#storedCount >= this.#capacity;
  }

  get isEmpty() {
    return this.#storedCount === 0;
  }

  get fillRatio() {
    return this.#capacity > 0 ? this.#storedCount / this.#capacity : 0;
  }

  get deliveryFlashTimer() {
    return this.#deliveryFlashTimer;
  }

  setEnabled(enabled) {
    this.#enabled = Boolean(enabled);
    return this.#enabled;
  }

  getBounds() {
    return {
      type: 'rect',
      x: this.#x,
      y: this.#y,
      width: this.#width,
      height: this.#height,
    };
  }

  getIntakeRegion() {
    const padX = CISTERN_DEFAULTS.intakePaddingX;
    return {
      type: 'rect',
      x: this.#x - padX,
      y: this.#y - 10,
      width: this.#width + padX * 2,
      height: CISTERN_DEFAULTS.intakeHeight,
    };
  }

  hasDelivered(parcelId) {
    return this.#deliveredIds.has(parcelId);
  }

  canAccept(parcel) {
    if (!this.#enabled || this.isFull || !parcel || !parcel.active) {
      return false;
    }
    return !this.#deliveredIds.has(parcel.id);
  }

  isParcelInIntake(parcel) {
    if (!parcel) {
      return false;
    }
    return circleIntersectsRect(
      parcel.x,
      parcel.y,
      parcel.radius,
      this.getIntakeRegion()
    );
  }

  acceptParcel(parcel, { requireIntake = true } = {}) {
    if (!this.canAccept(parcel)) {
      return false;
    }
    if (requireIntake && !this.isParcelInIntake(parcel)) {
      return false;
    }

    this.#deliveredIds.add(parcel.id);
    this.#storedCount += 1;
    this.#deliveryFlashTimer = CISTERN_DEFAULTS.deliveryFlashDuration;
    parcel.release();
    parcel.setVelocity(0, 0);
    parcel.setActive(false);
    return true;
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return;
    }
    if (this.#deliveryFlashTimer > 0) {
      this.#deliveryFlashTimer = Math.max(0, this.#deliveryFlashTimer - dt);
    }
  }

  reset() {
    this.#storedCount = 0;
    this.#deliveredIds.clear();
    this.#deliveryFlashTimer = 0;
    this.#enabled = this.#initialEnabled;
  }

  getState() {
    return {
      id: this.#id,
      name: this.#name,
      x: this.#x,
      y: this.#y,
      width: this.#width,
      height: this.#height,
      capacity: this.#capacity,
      storedCount: this.#storedCount,
      fillRatio: this.fillRatio,
      isFull: this.isFull,
      isEmpty: this.isEmpty,
      enabled: this.#enabled,
      deliveryFlashTimer: this.#deliveryFlashTimer,
    };
  }
}
