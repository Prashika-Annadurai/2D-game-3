/**
 * Reusable objective manager tracking water deliveries across one or more cisterns.
 * Independent of Canvas rendering.
 */
export class ObjectiveManager {
  #requiredDeliveries;
  #deliveredCount = 0;
  #cisterns = [];
  #completed = false;

  constructor({ requiredDeliveries = 3 } = {}) {
    this.#requiredDeliveries = Math.max(1, Math.floor(requiredDeliveries));
  }

  get requiredDeliveries() {
    return this.#requiredDeliveries;
  }

  get deliveredCount() {
    return this.#deliveredCount;
  }

  get isCompleted() {
    return this.#completed;
  }

  get progressRatio() {
    return Math.min(1, this.#deliveredCount / this.#requiredDeliveries);
  }

  setRequiredDeliveries(count) {
    this.#requiredDeliveries = Math.max(1, Math.floor(count));
    this.#completed = this.#deliveredCount >= this.#requiredDeliveries;
  }

  setCisterns(cisterns = []) {
    this.#cisterns = [...cisterns];
    this.syncFromCisterns();
  }

  syncFromCisterns() {
    if (this.#cisterns.length === 0) {
      return this.#completed;
    }
    const totalStored = this.#cisterns.reduce(
      (sum, cistern) => sum + cistern.storedCount,
      0
    );
    this.#deliveredCount = Math.min(totalStored, this.#requiredDeliveries);
    this.#completed = this.#deliveredCount >= this.#requiredDeliveries;
    return this.#completed;
  }

  recordDelivery(amount = 1) {
    if (!Number.isFinite(amount) || amount <= 0 || this.#completed) {
      return this.#completed;
    }
    this.#deliveredCount = Math.min(
      this.#requiredDeliveries,
      this.#deliveredCount + Math.floor(amount)
    );
    this.#completed = this.#deliveredCount >= this.#requiredDeliveries;
    return this.#completed;
  }

  reset() {
    this.#deliveredCount = 0;
    this.#completed = false;
  }

  getProgress() {
    return {
      delivered: this.#deliveredCount,
      required: this.#requiredDeliveries,
      remaining: Math.max(0, this.#requiredDeliveries - this.#deliveredCount),
      ratio: this.progressRatio,
      completed: this.#completed,
      label: `DELIVER WATER: ${this.#deliveredCount} / ${this.#requiredDeliveries}`,
    };
  }
}
