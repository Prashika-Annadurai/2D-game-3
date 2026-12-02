import { BASIN_DEFAULTS, WATER_DEFAULTS } from './config.js';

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
 * Reusable intermediate water basin that receives discharged water parcels
 * and supplies stored parcels to adjacent downstream screw pumps.
 * Preserves 1:1 water conservation by tracking stored parcel IDs.
 */
export class IntermediateBasin {
  #id;
  #name;
  #x;
  #y;
  #width;
  #height;
  #capacity;
  #enabled;
  #initialEnabled;
  #storedParcelIds = [];
  #storedIdSet = new Set();
  #supplyCooldown = 0;
  #flashTimer = 0;

  constructor({
    id,
    name = id,
    x,
    y,
    width = BASIN_DEFAULTS.defaultWidth,
    height = BASIN_DEFAULTS.defaultHeight,
    capacity = BASIN_DEFAULTS.defaultCapacity,
    enabled = true,
  }) {
    if (!id) {
      throw new Error('IntermediateBasin requires a unique id.');
    }

    this.#id = id;
    this.#name = name;
    this.#x = x;
    this.#y = y;
    this.#width = Math.max(24, width);
    this.#height = Math.max(20, height);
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
    return this.#storedParcelIds.length;
  }

  get isEmpty() {
    return this.#storedParcelIds.length === 0;
  }

  get isFull() {
    return this.#storedParcelIds.length >= this.#capacity;
  }

  get fillRatio() {
    return this.#capacity > 0 ? this.#storedParcelIds.length / this.#capacity : 0;
  }

  get enabled() {
    return this.#enabled;
  }

  get flashTimer() {
    return this.#flashTimer;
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
    const padX = BASIN_DEFAULTS.intakePaddingX;
    return {
      type: 'rect',
      x: this.#x - padX,
      y: this.#y - 10,
      width: this.#width + padX * 2,
      height: BASIN_DEFAULTS.intakeHeight,
    };
  }

  hasStoredParcel(parcelId) {
    return this.#storedIdSet.has(parcelId);
  }

  canAccept(parcel) {
    if (
      !this.#enabled ||
      this.isFull ||
      !parcel ||
      !parcel.active ||
      parcel.pumpId !== null
    ) {
      return false;
    }
    return !this.#storedIdSet.has(parcel.id);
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

    this.#storedParcelIds.push(parcel.id);
    this.#storedIdSet.add(parcel.id);
    this.#flashTimer = BASIN_DEFAULTS.flashDuration;
    parcel.release();
    parcel.setVelocity(0, 0);
    parcel.setActive(false);
    return true;
  }

  isPumpConnected(pumpGeom) {
    if (!pumpGeom) {
      return false;
    }
    return circleIntersectsRect(
      pumpGeom.intakeX,
      pumpGeom.intakeY,
      WATER_DEFAULTS.intakeCaptureRadius,
      this.getBounds()
    );
  }

  canSupplyPump(pump, pumpGeom) {
    if (
      !this.#enabled ||
      this.isEmpty ||
      this.#supplyCooldown > 0 ||
      !pump ||
      !pump.enabled ||
      !pump.isRotating ||
      pump.direction !== 1
    ) {
      return false;
    }
    return this.isPumpConnected(pumpGeom);
  }

  supplyParcelToPump(pump, pumpGeom, getParcelById) {
    if (!this.canSupplyPump(pump, pumpGeom) || typeof getParcelById !== 'function') {
      return null;
    }

    const parcelId = this.#storedParcelIds.shift();
    this.#storedIdSet.delete(parcelId);
    const parcel = getParcelById(parcelId);
    if (!parcel) {
      return null;
    }

    parcel.setActive(true);
    parcel.setPosition(pumpGeom.intakeX, pumpGeom.intakeY);
    parcel.setVelocity(0, 0);
    parcel.captureBy(pump.id, -pumpGeom.halfLength);
    this.#supplyCooldown = BASIN_DEFAULTS.supplyCooldown;
    this.#flashTimer = BASIN_DEFAULTS.flashDuration;
    return parcel;
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return;
    }
    if (this.#supplyCooldown > 0) {
      this.#supplyCooldown = Math.max(0, this.#supplyCooldown - dt);
    }
    if (this.#flashTimer > 0) {
      this.#flashTimer = Math.max(0, this.#flashTimer - dt);
    }
  }

  reset() {
    this.#storedParcelIds.length = 0;
    this.#storedIdSet.clear();
    this.#supplyCooldown = 0;
    this.#flashTimer = 0;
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
      storedCount: this.storedCount,
      fillRatio: this.fillRatio,
      isEmpty: this.isEmpty,
      isFull: this.isFull,
      enabled: this.#enabled,
      flashTimer: this.#flashTimer,
    };
  }
}
