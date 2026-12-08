#!/usr/bin/env tsx
// @nx-target-name: serve
import { SteamWebApiClient } from '@steam-achievements/server/steam-web-api';
import { createApp } from './app/app';
import { loadConfig } from './app/config';

const config = loadConfig(process.env);
const app = createApp({
  steam: new SteamWebApiClient({ apiKey: config.steamApiKey }),
  corsOrigins: config.corsOrigins
});

const server = app.listen(config.port, config.host, async (error?: Error) => {
  if (error) {
    throw error;
  }
  console.log(`[ ready ] http://${config.host}:${config.port}/api`);
  // Set when Nx waits for this server to be ready
  if (process.env.NX_READY_SIGNAL_SOCKET) {
    try {
      // Function keeps TypeScript and bundlers from rewriting or bundling the import
      const load = new Function('s', 'return import(s)') as (
        s: string
      ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
      (await load('@nx/js/ready-signal')).emitReadySignal(server);
    } catch {
      // @nx/js isn't installed
    }
  }
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
