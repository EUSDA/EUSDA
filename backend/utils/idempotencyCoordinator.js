/**
 * Short-lived in-process coordination lock & TTL cache for C2B callback concurrency.
 *
 * IMPORTANT: This is ONLY a temporary processing coordination layer (default 60s TTL).
 * It NEVER replaces the permanent database-level unique index on TransID.
 */

const DEFAULT_TTL_SECONDS = 60;

function resolveTtlMs(ttlSeconds) {
  const candidate =
    ttlSeconds !== undefined
      ? Number(ttlSeconds)
      : Number(process.env.C2B_IDEMPOTENCY_TTL_SECONDS || DEFAULT_TTL_SECONDS);

  if (!Number.isFinite(candidate) || candidate <= 0) {
    return DEFAULT_TTL_SECONDS * 1000;
  }
  return Math.floor(candidate * 1000);
}

class IdempotencyCoordinator {
  constructor(options = {}) {
    this.ttlMs = resolveTtlMs(options.ttlSeconds);
    this.inFlight = new Map();
    this.recentCompletions = new Map();
  }

  getTtlMs() {
    return this.ttlMs;
  }

  _pruneExpired(now = Date.now()) {
    for (const [key, entry] of this.recentCompletions.entries()) {
      if (entry.expiresAt <= now) {
        this.recentCompletions.delete(key);
      }
    }
  }

  hasRecentCompletion(key, now = Date.now()) {
    const entry = this.recentCompletions.get(key);
    if (!entry) return false;
    if (entry.expiresAt <= now) {
      this.recentCompletions.delete(key);
      return false;
    }
    return true;
  }

  markCompleted(key, now = Date.now()) {
    this._pruneExpired(now);
    this.recentCompletions.set(key, {
      expiresAt: now + this.ttlMs,
    });
  }

  /**
   * Coordinate concurrent work for the same TransID.
   * - If another call for `key` is currently executing, awaits the same promise so
   *   concurrent callers never falsely acknowledge a failing persistence attempt.
   * - On failure, clears in-flight state immediately so retries are never blocked.
   */
  async coordinate(key, workFn) {
    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    const promise = (async () => {
      try {
        const result = await workFn();
        if (result && result.persisted) {
          this.markCompleted(key);
        }
        return result;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  clear() {
    this.inFlight.clear();
    this.recentCompletions.clear();
  }
}

module.exports = {
  IdempotencyCoordinator,
  DEFAULT_TTL_SECONDS,
  resolveTtlMs,
};
