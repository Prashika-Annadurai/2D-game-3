import { WATER_PARCEL_STATES } from './config.js';

/**
 * Computes oriented geometry for a ScrewPump in logical Canvas coordinates.
 * Shaft axis unit vector points from lower intake (-halfLength) to upper exit (+halfLength).
 */
export function getPumpTransportGeometry(pump) {
  const halfLength = pump.length / 2;
  const ux = Math.cos(pump.tiltAngle);
  const uy = Math.sin(pump.tiltAngle);
  const nx = -uy;
  const ny = ux;

  return {
    halfLength,
    ux,
    uy,
    nx,
    ny,
    intakeX: pump.x - ux * halfLength,
    intakeY: pump.y - uy * halfLength,
    exitX: pump.x + ux * halfLength,
    exitY: pump.y + uy * halfLength,
  };
}

/**
 * Reusable manager for registering, tracking, resetting, and updating water parcels.
 */
export class WaterManager {
  #parcels = new Map();

  get count() {
    return this.#parcels.size;
  }

  addParcel(parcel) {
    if (!parcel || !parcel.id) {
      throw new Error('WaterManager requires a valid WaterParcel with an id.');
    }
    if (this.#parcels.has(parcel.id)) {
      return false;
    }
    this.#parcels.set(parcel.id, parcel);
    return true;
  }

  removeParcel(id) {
    return this.#parcels.delete(id);
  }

  getParcel(id) {
    return this.#parcels.get(id) ?? null;
  }

  getParcels() {
    return [...this.#parcels.values()];
  }

  getActiveParcels() {
    return this.getParcels().filter((parcel) => parcel.active);
  }

  clear() {
    this.#parcels.clear();
  }

  reset() {
    for (const parcel of this.#parcels.values()) {
      parcel.reset();
    }
  }

  update(dt, _pumps = []) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return;
    }

    for (const parcel of this.#parcels.values()) {
      if (!parcel.active) {
        continue;
      }
      if (parcel.pumpId === null && parcel.movementState === WATER_PARCEL_STATES.STATIONARY) {
        parcel.setVelocity(0, 0);
      }
      parcel.update(dt);
    }
  }
}
