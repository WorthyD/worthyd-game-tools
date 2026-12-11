# util-rate-limiter

`@worthyd/shared/utils/rate-limiter`: `createRateLimiter({ requestsPerSecond })` runs async tasks no
faster than a set rate (task starts are spaced `1000 / requestsPerSecond` ms apart). Plain TypeScript,
so it works in Node (the Steam proxy) and in Angular apps.
