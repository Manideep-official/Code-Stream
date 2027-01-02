'use strict';

/**
 * Bounded async concurrency scheduler with backpressure and wait timeouts.
 * Protects the server from fork storms when thousands of students submit at once.
 */
class ExecutionQueue {
  constructor({ maxConcurrent = 8, maxQueueSize = 2000, queueTimeoutMs = 15000 } = {}) {
    this.maxConcurrent = maxConcurrent;
    this.maxQueueSize = maxQueueSize;
    this.queueTimeoutMs = queueTimeoutMs;

    this.active = 0;
    this.queue = [];
    this.completed = 0;
    this.rejected = 0;
    this.timedOutInQueue = 0;
    this.peakActive = 0;
    this.peakQueue = 0;
    this.totalWaitMs = 0;
    this.totalRunMs = 0;
    this.draining = false;
  }

  schedule(taskFn, { timeoutMs = this.queueTimeoutMs } = {}) {
    if (this.draining) {
      this.rejected++;
      const err = new Error('Server is shutting down');
      err.code = 'SHUTTING_DOWN';
      err.status = 503;
      return Promise.reject(err);
    }

    if (this.active < this.maxConcurrent && this.queue.length === 0) {
      return this._runNow(taskFn, Date.now());
    }

    if (this.queue.length >= this.maxQueueSize) {
      this.rejected++;
      const err = new Error('Sandbox execution queue is full. Please retry shortly.');
      err.code = 'QUEUE_FULL';
      err.status = 503;
      err.retryAfterSec = 2;
      return Promise.reject(err);
    }

    return new Promise((resolve, reject) => {
      const enqueuedAt = Date.now();
      const item = {
        taskFn,
        enqueuedAt,
        resolve,
        reject,
        timer: null,
        cancelled: false,
      };

      item.timer = setTimeout(() => {
        if (item.cancelled) return;
        item.cancelled = true;
        const idx = this.queue.indexOf(item);
        if (idx !== -1) this.queue.splice(idx, 1);
        this.timedOutInQueue++;
        const err = new Error('Request timed out waiting in execution queue.');
        err.code = 'QUEUE_TIMEOUT';
        err.status = 503;
        err.retryAfterSec = 1;
        reject(err);
      }, timeoutMs);

      if (item.timer.unref) item.timer.unref();

      this.queue.push(item);
      if (this.queue.length > this.peakQueue) this.peakQueue = this.queue.length;
    });
  }

  _runNow(taskFn, enqueuedAt) {
    this.active++;
    if (this.active > this.peakActive) this.peakActive = this.active;
    const startedAt = Date.now();
    this.totalWaitMs += startedAt - enqueuedAt;

    return Promise.resolve()
      .then(() => taskFn({ queueWaitMs: startedAt - enqueuedAt }))
      .finally(() => {
        this.active--;
        this.completed++;
        this.totalRunMs += Date.now() - startedAt;
        this._drainNext();
      });
  }

  _drainNext() {
    while (this.active < this.maxConcurrent && this.queue.length > 0) {
      const item = this.queue.shift();
      if (item.cancelled) continue;
      if (item.timer) clearTimeout(item.timer);
      this._runNow(item.taskFn, item.enqueuedAt).then(item.resolve, item.reject);
    }
  }

  /**
   * Stop accepting new jobs and wait until in-flight jobs complete (or deadline expires).
   */
  async drain(timeoutMs = 10000) {
    this.draining = true;
    // Reject queued items not yet started
    while (this.queue.length > 0) {
      const item = this.queue.shift();
      if (item.timer) clearTimeout(item.timer);
      item.cancelled = true;
      const err = new Error('Server is shutting down');
      err.code = 'SHUTTING_DOWN';
      err.status = 503;
      item.reject(err);
    }

    const deadline = Date.now() + timeoutMs;
    while (this.active > 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  stats() {
    return {
      active: this.active,
      queued: this.queue.length,
      max_concurrent: this.maxConcurrent,
      max_queue_size: this.maxQueueSize,
      completed: this.completed,
      rejected: this.rejected,
      queue_timeouts: this.timedOutInQueue,
      peak_active: this.peakActive,
      peak_queue: this.peakQueue,
      avg_wait_ms: this.completed > 0 ? Math.round(this.totalWaitMs / this.completed) : 0,
      avg_run_ms: this.completed > 0 ? Math.round(this.totalRunMs / this.completed) : 0,
    };
  }
}

module.exports = { ExecutionQueue };
