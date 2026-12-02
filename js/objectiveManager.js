/**
 * Reusable objective manager tracking water deliveries across cisterns
 * and optional beacon-prism alignment requirements.
 * Independent of Canvas rendering.
 */
export class ObjectiveManager {
  #requiredDeliveries;
  #requiredLitPrisms;
  #deliveredCount = 0;
  #litPrismsCount = 0;
  #cisterns = [];
  #prisms = [];
  #completed = false;

  constructor({ requiredDeliveries = 3, requiredLitPrisms = 0 } = {}) {
    this.#requiredDeliveries = Math.max(1, Math.floor(requiredDeliveries));
    this.#requiredLitPrisms = Math.max(0, Math.floor(requiredLitPrisms));
  }

  get requiredDeliveries() {
    return this.#requiredDeliveries;
  }

  get requiredLitPrisms() {
    return this.#requiredLitPrisms;
  }

  get deliveredCount() {
    return this.#deliveredCount;
  }

  get litPrismsCount() {
    return this.#litPrismsCount;
  }

  get isCompleted() {
    return this.#completed;
  }

  get progressRatio() {
    return Math.min(1, this.#deliveredCount / this.#requiredDeliveries);
  }

  setRequiredDeliveries(count) {
    this.#requiredDeliveries = Math.max(1, Math.floor(count));
    this.#recomputeCompletion();
  }

  setRequiredLitPrisms(count) {
    this.#requiredLitPrisms = Math.max(0, Math.floor(count));
    this.#recomputeCompletion();
  }

  setCisterns(cisterns = []) {
    this.#cisterns = [...cisterns];
    this.syncFromCisterns(this.#prisms);
  }

  setPrisms(prisms = []) {
    this.#prisms = [...prisms];
    this.syncFromCisterns(this.#prisms);
  }

  syncFromCisterns(prisms = this.#prisms) {
    this.#prisms = [...prisms];
    if (this.#cisterns.length > 0) {
      const totalStored = this.#cisterns.reduce(
        (sum, cistern) => sum + cistern.storedCount,
        0
      );
      this.#deliveredCount = Math.min(totalStored, this.#requiredDeliveries);
    }
    this.#litPrismsCount = this.#prisms.filter((p) => p.isHit).length;
    this.#recomputeCompletion();
    return this.#completed;
  }

  recordDelivery(amount = 1) {
    if (!Number.isFinite(amount) || amount <= 0) {
      return this.#completed;
    }
    this.#deliveredCount = Math.min(
      this.#requiredDeliveries,
      this.#deliveredCount + Math.floor(amount)
    );
    this.#recomputeCompletion();
    return this.#completed;
  }

  reset() {
    this.#deliveredCount = 0;
    this.#litPrismsCount = 0;
    this.#completed = false;
  }

  getProgress() {
    const label =
      this.#requiredLitPrisms > 0
        ? `WATER: ${this.#deliveredCount}/${this.#requiredDeliveries} • PRISMS: ${Math.min(this.#litPrismsCount, this.#requiredLitPrisms)}/${this.#requiredLitPrisms}`
        : `DELIVER WATER: ${this.#deliveredCount} / ${this.#requiredDeliveries}`;

    return {
      delivered: this.#deliveredCount,
      required: this.#requiredDeliveries,
      litPrisms: this.#litPrismsCount,
      requiredLitPrisms: this.#requiredLitPrisms,
      remaining: Math.max(0, this.#requiredDeliveries - this.#deliveredCount),
      ratio: this.progressRatio,
      completed: this.#completed,
      label,
    };
  }

  #recomputeCompletion() {
    const waterDone = this.#deliveredCount >= this.#requiredDeliveries;
    const opticsDone = this.#litPrismsCount >= this.#requiredLitPrisms;
    this.#completed = waterDone && opticsDone;
  }
}
