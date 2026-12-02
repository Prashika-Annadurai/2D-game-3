import { WATER_DEFAULTS, WATER_PARCEL_STATES } from './config.js';

const VALID_MOVEMENT_STATES = new Set(Object.values(WATER_PARCEL_STATES));

/**
 * Reusable simulation model for a single water parcel,
 * independent of Canvas rendering.
 */
export class WaterParcel {
  #id;
  #x;
  #y;
  #radius;
  #vx;
  #vy;
  #movementState;
  #pumpId;
  #localAlong;
  #active;
  #initialConfig;

  constructor({
    id,
    x,
    y,
    radius = WATER_DEFAULTS.defaultRadius,
    vx = 0,
    vy = 0,
    movementState = WATER_PARCEL_STATES.STATIONARY,
    pumpId = null,
    localAlong = 0,
    active = true,
  }) {
    if (!id) {
      throw new Error('WaterParcel requires a unique id.');
    }
    if (!VALID_MOVEMENT_STATES.has(movementState)) {
      throw new Error(`Invalid WaterParcel movementState: ${movementState}`);
    }

    this.#id = id;
    this.#x = x;
    this.#y = y;
    this.#radius = Math.max(2, radius);
    this.#vx = vx;
    this.#vy = vy;
    this.#movementState = movementState;
    this.#pumpId = pumpId;
    this.#localAlong = localAlong;
    this.#active = Boolean(active);

    this.#initialConfig = Object.freeze({
      x: this.#x,
      y: this.#y,
      radius: this.#radius,
      vx: this.#vx,
      vy: this.#vy,
      movementState: this.#movementState,
      pumpId: this.#pumpId,
      localAlong: this.#localAlong,
      active: this.#active,
    });
  }

  get id() {
    return this.#id;
  }

  get x() {
    return this.#x;
  }

  get y() {
    return this.#y;
  }

  get radius() {
    return this.#radius;
  }

  get vx() {
    return this.#vx;
  }

  get vy() {
    return this.#vy;
  }

  get movementState() {
    return this.#movementState;
  }

  get pumpId() {
    return this.#pumpId;
  }

  get localAlong() {
    return this.#localAlong;
  }

  get active() {
    return this.#active;
  }

  get isCaptured() {
    return this.#pumpId !== null;
  }

  setPosition(x, y) {
    if (Number.isFinite(x)) {
      this.#x = x;
    }
    if (Number.isFinite(y)) {
      this.#y = y;
    }
  }

  setVelocity(vx, vy) {
    if (Number.isFinite(vx)) {
      this.#vx = vx;
    }
    if (Number.isFinite(vy)) {
      this.#vy = vy;
    }
  }

  setMovementState(state) {
    if (!VALID_MOVEMENT_STATES.has(state)) {
      throw new Error(`Invalid WaterParcel movementState: ${state}`);
    }
    this.#movementState = state;
  }

  setLocalAlong(value) {
    if (Number.isFinite(value)) {
      this.#localAlong = value;
    }
  }

  setActive(active) {
    this.#active = Boolean(active);
    if (!this.#active) {
      this.#vx = 0;
      this.#vy = 0;
      this.#pumpId = null;
    }
  }

  captureBy(pumpId, localAlong = 0) {
    if (!this.#active || !pumpId) {
      return false;
    }
    this.#pumpId = pumpId;
    this.#localAlong = localAlong;
    this.#movementState = WATER_PARCEL_STATES.CAPTURED;
    return true;
  }

  release(nextState = WATER_PARCEL_STATES.STATIONARY) {
    this.#pumpId = null;
    this.#localAlong = 0;
    this.setMovementState(nextState);
  }

  update(dt) {
    if (!this.#active || !Number.isFinite(dt) || dt <= 0) {
      return;
    }
    if (this.#pumpId === null) {
      this.#x += this.#vx * dt;
      this.#y += this.#vy * dt;
    }
  }

  reset() {
    this.#x = this.#initialConfig.x;
    this.#y = this.#initialConfig.y;
    this.#radius = this.#initialConfig.radius;
    this.#vx = this.#initialConfig.vx;
    this.#vy = this.#initialConfig.vy;
    this.#movementState = this.#initialConfig.movementState;
    this.#pumpId = this.#initialConfig.pumpId;
    this.#localAlong = this.#initialConfig.localAlong;
    this.#active = this.#initialConfig.active;
  }

  getState() {
    return {
      id: this.#id,
      x: this.#x,
      y: this.#y,
      radius: this.#radius,
      vx: this.#vx,
      vy: this.#vy,
      movementState: this.#movementState,
      pumpId: this.#pumpId,
      localAlong: this.#localAlong,
      active: this.#active,
    };
  }
}
