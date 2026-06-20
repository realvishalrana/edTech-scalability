/**
 * A minimal circuit breaker with three states:
 *   CLOSED    -> normal; calls go through
 *   OPEN      -> too many recent failures; reject immediately for cooldownMs
 *   HALF_OPEN -> cooldown elapsed; allow ONE trial call to test recovery
 */
class CircuitBreaker {
  constructor({ failureThreshold = 3, cooldownMs = 10000 } = {}) {
    this.failureThreshold = failureThreshold;
    this.cooldownMs = cooldownMs;
    this.state = 'CLOSED';
    this.failureCount = 0;
    this.nextTryTime = 0;
  }

  async call(fn) {
    if (this.state === 'OPEN') {
      if (Date.now() < this.nextTryTime) {
        throw new Error('circuit_open');
      }
      this.state = 'HALF_OPEN';
    }

    try {
      const result = await fn();
      this._onSuccess();
      return result;
    } catch (err) {
      this._onFailure();
      throw err;
    }
  }

  _onSuccess() {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  _onFailure() {
    this.failureCount += 1;
    if (this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN';
      this.nextTryTime = Date.now() + this.cooldownMs;
    }
  }
}

module.exports = { CircuitBreaker };
