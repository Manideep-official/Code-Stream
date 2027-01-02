'use strict';

const fs = require('node:fs');

/**
 * Bounded LRU + TTL cache using native Map insertion-order semantics.
 * O(1) get, set, delete, and automatic eviction.
 */
class LRUCache {
  constructor({ maxEntries = 5000, ttlMs = 300000, onEvict = null } = {}) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
    this.onEvict = onEvict;
    this.map = new Map();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  get(key) {
    if (this.maxEntries <= 0) {
      this.misses++;
      return undefined;
    }
    const entry = this.map.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (entry.expiresAt <= Date.now()) {
      this.delete(key);
      this.misses++;
      return undefined;
    }
    // Promote to most-recently-used
    this.map.delete(key);
    this.map.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key, value, ttlMs = this.ttlMs) {
    if (this.maxEntries <= 0) return;
    if (this.map.has(key)) {
      const old = this.map.get(key);
      this.map.delete(key);
      if (this.onEvict && old.value !== value) this.onEvict(old.value, key);
    }
    while (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      const oldest = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      this.evictions++;
      if (this.onEvict && oldest) this.onEvict(oldest.value, oldestKey);
    }
    this.map.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  delete(key) {
    const entry = this.map.get(key);
    if (!entry) return false;
    this.map.delete(key);
    if (this.onEvict) this.onEvict(entry.value, key);
    return true;
  }

  pruneExpired() {
    const now = Date.now();
    let pruned = 0;
    for (const [key, entry] of this.map) {
      if (entry.expiresAt <= now) {
        this.map.delete(key);
        if (this.onEvict) this.onEvict(entry.value, key);
        pruned++;
      }
    }
    return pruned;
  }

  clear() {
    if (this.onEvict) {
      for (const [key, entry] of this.map) {
        this.onEvict(entry.value, key);
      }
    }
    this.map.clear();
  }

  stats() {
    const total = this.hits + this.misses;
    return {
      size: this.map.size,
      max_entries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hit_rate: total > 0 ? Number((this.hits / total).toFixed(4)) : 0,
    };
  }
}

/**
 * Safely remove cached compiled artifact directory on eviction.
 * Uses refCount so in-flight executions aren't deleted mid-run.
 */
function safeRemoveArtifact(entry) {
  if (!entry || !entry.dir) return;
  entry.evicted = true;
  if ((entry.refCount || 0) <= 0) {
    fs.rm(entry.dir, { recursive: true, force: true }, () => {});
  }
}

/**
 * Single-flight request coalescer:
 * If 500 students hit "Run" on the exact same snippet simultaneously on a cold cache,
 * only 1 sandbox execution runs and all 500 share its resolved result.
 */
class SingleFlight {
  constructor() {
    this.inflight = new Map();
    this.coalesced = 0;
  }

  async run(key, fn) {
    const existing = this.inflight.get(key);
    if (existing) {
      this.coalesced++;
      return existing.then((res) => ({ ...res, coalesced: true }));
    }
    const promise = Promise.resolve().then(fn);
    this.inflight.set(key, promise);
    try {
      return await promise;
    } finally {
      this.inflight.delete(key);
    }
  }

  stats() {
    return {
      inflight: this.inflight.size,
      coalesced_total: this.coalesced,
    };
  }
}

module.exports = { LRUCache, SingleFlight, safeRemoveArtifact };
