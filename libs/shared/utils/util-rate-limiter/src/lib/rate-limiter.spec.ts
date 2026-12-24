import { createRateLimiter } from './rate-limiter';

function fakeClock() {
  let time = 1_000;
  const waits: number[] = [];
  return {
    now: () => time,
    sleep: async (ms: number) => {
      waits.push(ms);
      time += ms;
    },
    advance: (ms: number) => (time += ms),
    waits
  };
}

describe('createRateLimiter', () => {
  it('spaces task starts evenly at the set rate', async () => {
    jest.useFakeTimers({ now: 1_000 });
    try {
      const limiter = createRateLimiter({ requestsPerSecond: 4 });
      const starts: number[] = [];
      const all = Promise.all(Array.from({ length: 5 }, () => limiter.schedule(async () => starts.push(Date.now()))));
      await jest.advanceTimersByTimeAsync(1_000);
      await all;

      expect(starts.map((t) => t - 1_000)).toEqual([0, 250, 500, 750, 1_000]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('runs at once when the last task was long enough ago', async () => {
    const clock = fakeClock();
    const limiter = createRateLimiter({ requestsPerSecond: 2, now: clock.now, sleep: clock.sleep });
    await limiter.schedule(async () => undefined);
    clock.advance(600);
    await limiter.schedule(async () => undefined);
    expect(clock.waits).toEqual([]);
  });

  it('returns the task result and passes on its error', async () => {
    const limiter = createRateLimiter({ requestsPerSecond: 1000 });
    await expect(limiter.schedule(async () => 42)).resolves.toBe(42);
    await expect(limiter.schedule(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
  });

  it('rejects a rate that is not positive', () => {
    expect(() => createRateLimiter({ requestsPerSecond: 0 })).toThrow('positive');
    expect(() => createRateLimiter({ requestsPerSecond: Number.NaN })).toThrow('positive');
  });
});
