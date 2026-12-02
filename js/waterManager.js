import { WATER_DEFAULTS, WATER_PARCEL_STATES } from './config.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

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
 * Reusable manager for registering, tracking, colliding, and transporting water parcels.
 */
export class WaterManager {
  #parcels = new Map();
  #windDriftFactor = WATER_DEFAULTS.windDriftFactor;

  get count() {
    return this.#parcels.size;
  }

  get windDriftFactor() {
    return this.#windDriftFactor;
  }

  setWindDriftFactor(factor) {
    if (!Number.isFinite(factor) || factor < 0) {
      return false;
    }
    this.#windDriftFactor = factor;
    return true;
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

  update(dt, pumps = [], cisterns = [], windState = null, options = {}) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return [];
    }

    const driftFactor = Number.isFinite(options.windDriftFactor)
      ? Math.max(0, options.windDriftFactor)
      : this.#windDriftFactor;
    const basins = Array.isArray(options.basins) ? options.basins : [];

    for (const basin of basins) {
      basin.update(dt);
    }

    const pumpEntries = pumps.map((pump) => ({
      pump,
      mech: pump.getMechanicalState(),
      geom: getPumpTransportGeometry(pump),
    }));
    const pumpById = new Map(pumpEntries.map((entry) => [entry.pump.id, entry]));
    const deliveries = [];

    for (const parcel of this.#parcels.values()) {
      if (!parcel.active) {
        continue;
      }

      if (parcel.pumpId !== null) {
        this.#updateCapturedParcel(parcel, dt, pumpById);
      } else {
        this.#updateFreeParcel(parcel, dt, pumpEntries, windState, driftFactor);
      }

      if (parcel.active && cisterns.length > 0) {
        for (const cistern of cisterns) {
          if (cistern.acceptParcel(parcel, { requireIntake: true })) {
            deliveries.push({
              parcelId: parcel.id,
              cisternId: cistern.id,
            });
            break;
          }
        }
      }

      if (parcel.active && basins.length > 0) {
        for (const basin of basins) {
          if (basin.acceptParcel(parcel, { requireIntake: true })) {
            break;
          }
        }
      }
    }

    // Supply stored water from intermediate basins into connected downstream pumps
    for (const basin of basins) {
      for (const { pump, geom } of pumpEntries) {
        if (basin.canSupplyPump(pump, geom)) {
          basin.supplyParcelToPump(pump, geom, (id) => this.getParcel(id));
          break;
        }
      }
    }

    return deliveries;
  }

  #updateCapturedParcel(parcel, dt, pumpById) {
    const entry = pumpById.get(parcel.pumpId);
    if (!entry) {
      parcel.release(WATER_PARCEL_STATES.STATIONARY);
      parcel.setVelocity(0, 0);
      return;
    }

    const { mech, geom, pump } = entry;
    if (!mech.enabled || !mech.isRotating || mech.direction === 0) {
      parcel.setVelocity(0, 0);
      parcel.setMovementState(WATER_PARCEL_STATES.STATIONARY);
      parcel.setPosition(
        pump.x + geom.ux * parcel.localAlong,
        pump.y + geom.uy * parcel.localAlong
      );
      return;
    }

    const rawAxialSpeed =
      mech.angularVelocity * WATER_DEFAULTS.transportPitchFactor;
    const axialSpeed = clamp(
      rawAxialSpeed,
      -WATER_DEFAULTS.maxTransportSpeed,
      WATER_DEFAULTS.maxTransportSpeed
    );
    const nextAlong = parcel.localAlong + axialSpeed * dt;

    // Discharged from upper exit
    if (nextAlong >= geom.halfLength) {
      const exitOffset = parcel.radius * 0.5;
      parcel.setPosition(
        geom.exitX + geom.ux * exitOffset,
        geom.exitY + geom.uy * exitOffset
      );
      const exitSpeed = Math.max(24, axialSpeed * 0.55);
      parcel.setVelocity(geom.ux * exitSpeed, geom.uy * exitSpeed);
      parcel.release(WATER_PARCEL_STATES.DISCHARGED);
      return;
    }

    // Returned out of lower intake via reverse rotation
    if (nextAlong < -geom.halfLength) {
      const outOffset = parcel.radius + 4;
      parcel.setPosition(
        geom.intakeX - geom.ux * outOffset,
        geom.intakeY - geom.uy * outOffset
      );
      parcel.setVelocity(0, 0);
      parcel.release(WATER_PARCEL_STATES.STATIONARY);
      return;
    }

    // Smoothly transported along central shaft axis inside casing
    parcel.setLocalAlong(nextAlong);
    parcel.setPosition(
      pump.x + geom.ux * nextAlong,
      pump.y + geom.uy * nextAlong
    );
    parcel.setVelocity(geom.ux * axialSpeed, geom.uy * axialSpeed);
    parcel.setMovementState(WATER_PARCEL_STATES.TRANSPORTING);
  }

  #updateFreeParcel(
    parcel,
    dt,
    pumpEntries,
    windState = null,
    driftFactor = 0
  ) {
    // Only non-discharged parcels in the intake zone can be captured
    if (parcel.movementState !== WATER_PARCEL_STATES.DISCHARGED) {
      for (const { pump, mech, geom } of pumpEntries) {
        if (!mech.enabled || !mech.isRotating || mech.direction !== 1) {
          continue;
        }
        const dx = parcel.x - geom.intakeX;
        const dy = parcel.y - geom.intakeY;
        const captureLimit = WATER_DEFAULTS.intakeCaptureRadius + parcel.radius;
        if (dx * dx + dy * dy <= captureLimit * captureLimit) {
          parcel.captureBy(pump.id, -geom.halfLength);
          parcel.setPosition(geom.intakeX, geom.intakeY);
          parcel.setVelocity(0, 0);
          return;
        }
      }
    }

    if (parcel.movementState === WATER_PARCEL_STATES.DISCHARGED) {
      const signedForce =
        windState && windState.enabled !== false
          ? (windState.signedForce ?? 0)
          : 0;
      const windAccelX = signedForce * driftFactor;
      const nextVx = clamp(
        parcel.vx + windAccelX * dt,
        -WATER_DEFAULTS.maxHorizontalSpeed,
        WATER_DEFAULTS.maxHorizontalSpeed
      );
      const nextVy = clamp(
        parcel.vy + WATER_DEFAULTS.dischargeGravity * dt,
        -WATER_DEFAULTS.maxVerticalSpeed,
        WATER_DEFAULTS.maxVerticalSpeed
      );
      parcel.setVelocity(nextVx, nextVy);
      parcel.update(dt);

      if (parcel.y >= WATER_DEFAULTS.demoBasinY) {
        parcel.setPosition(parcel.x, WATER_DEFAULTS.demoBasinY);
        parcel.setVelocity(0, 0);
        parcel.setMovementState(WATER_PARCEL_STATES.STATIONARY);
      }
    } else {
      parcel.update(dt);
    }

    // Prevent free parcels from passing through pump outer casings
    for (const { pump, geom } of pumpEntries) {
      this.#resolveCasingCollision(parcel, pump, geom);
    }
  }

  #resolveCasingCollision(parcel, pump, geom) {
    const rx = parcel.x - pump.x;
    const ry = parcel.y - pump.y;
    const along = rx * geom.ux + ry * geom.uy;
    const perp = rx * geom.nx + ry * geom.ny;
    const minDist = pump.radius + parcel.radius;

    if (
      along > -geom.halfLength + 4 &&
      along < geom.halfLength - 4 &&
      Math.abs(perp) < minDist
    ) {
      const sign = perp >= 0 ? 1 : -1;
      const push = minDist * sign;
      parcel.setPosition(
        pump.x + geom.ux * along + geom.nx * push,
        pump.y + geom.uy * along + geom.ny * push
      );
    }
  }
}
