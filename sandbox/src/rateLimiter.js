'use strict';

/**
 * Memory-bounded sliding-window token bucket rate limiter.
 * Tracks per API-key or client IP with periodic cleanup so memory stays flat
 * even under massive traffic or spoofed IP bursts.
 */
class RateLimiter {
  constructor({ enabled = true, maxRequests = 120, windowMs = 60000, maxBuckets = 50000 } = {}) {
    this.enabled = enabled;
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.maxBuckets = maxBuckets;
    this.buckets = new Map();
    this.blocked = 0;

    this.gcInterval = setInterval(() => this.prune(), Math.min(windowMs, 60000));
    if (this.gcInterval.unref) this.gcInterval.unref();
  }

  check(key) {
    if (!this.enabled) {
      return { allowed: true, remaining: this.maxRequests, resetSec: 0 };
    }
    const now = Date.now();
    let bucket = this.buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      if (!bucket && this.buckets.size >= this.maxBuckets) {
        // Evict oldest key to keep memory strictly bounded
        const firstKey = this.buckets.keys().next().value;
        this.buckets.delete(firstKey);
      }
      bucket = { count: 0, resetAt: now + this.windowMs };
      this.buckets.set(key, bucket);
    }

    bucket.count++;
    const resetSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    if (bucket.count > this.maxRequests) {
      this.blocked++;
      return { allowed: false, remaining: 0, resetSec };
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - bucket.count),
      resetSec,
    };
  }

  prune() {
    const now = Date.now();
    for (const [key, bucket] of this.buckets) {
      if (now >= bucket.resetAt) this.buckets.delete(key);
    }
  }

  stop() {
    clearInterval(this.gcInterval);
  }

  stats() {
    return {
      enabled: this.enabled,
      active_clients: this.buckets.size,
      blocked_total: this.blocked,
      limit: this.maxRequests,
      window_ms: this.windowMs,
    };
  }
}

module.exports = { RateLimiter };
