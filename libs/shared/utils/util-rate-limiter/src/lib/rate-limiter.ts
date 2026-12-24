export interface RateLimiterOptions {
  /** Most tasks started in any one second. Must be above 0. */
  requestsPerSecond: number;
  /** Clock and timer, injected for tests. */
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** Runs async tasks no faster than a set rate, in the order they were scheduled. */
export interface RateLimiter {
  readonly requestsPerSecond: number;
  /** Waits for the next free slot, then runs the task and returns its result. */
  schedule<T>(task: () => Promise<T>): Promise<T>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Spaces task starts evenly, 1000 / requestsPerSecond ms apart, so a limit like an API's "4 requests
 * per second" is never exceeded even in bursts. Works in Node and the browser.
 */
export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const { requestsPerSecond, now = Date.now, sleep = defaultSleep } = options;
  if (!(requestsPerSecond > 0) || !Number.isFinite(requestsPerSecond)) {
    throw new Error(`requestsPerSecond must be a positive number, got ${requestsPerSecond}.`);
  }
  const interval = 1000 / requestsPerSecond;
  let nextSlot = 0;

  return {
    requestsPerSecond,
    async schedule<T>(task: () => Promise<T>): Promise<T> {
      const current = now();
      const start = Math.max(current, nextSlot);
      nextSlot = start + interval;
      if (start > current) {
        await sleep(start - current);
      }
      return task();
    }
  };
}
