import express, { ErrorRequestHandler, RequestHandler, Router } from 'express';
import { SteamApiErrorBody } from '@steam-achievements/models';
import { GameMetadataError, GameMetadataService, MAX_METADATA_APP_IDS } from '@steam-achievements/server/game-metadata';
import { SteamWebApiClient, SteamWebApiError } from '@steam-achievements/server/steam-web-api';

/** The Steam calls the routes need; a fake can stand in for tests. */
export type SteamDataSource = Pick<
  SteamWebApiClient,
  | 'resolveVanityUrl'
  | 'getPlayerSummary'
  | 'getOwnedGames'
  | 'getRecentlyPlayedGames'
  | 'getPlayerGameAchievements'
  | 'getPlayerGameProgress'
>;

export interface AppOptions {
  steam: SteamDataSource;
  corsOrigins: string[];
  /** Game metadata (IGDB, …); without it /games/metadata answers 501. */
  metadata?: Pick<GameMetadataService, 'getMetadata'>;
}

/** Seconds clients and CDNs may cache a Steam answer. Steam data changes slowly. */
const CACHE_SECONDS = 300;

export function createApp({ steam, corsOrigins, metadata }: AppOptions): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors(corsOrigins));

  const api = Router();
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  api.get('/players/resolve', async (req, res) => {
    const vanity = typeof req.query['vanity'] === 'string' ? req.query['vanity'].trim() : '';
    if (!vanity) {
      throw new SteamWebApiError('Pass the profile name as ?vanity=<name>.', 400);
    }
    cache(res).json({ steamId: await steam.resolveVanityUrl(vanity) });
  });

  api.get('/players/:steamId', async (req, res) => {
    cache(res).json(await steam.getPlayerSummary(req.params['steamId']));
  });

  api.get('/players/:steamId/games', async (req, res) => {
    cache(res).json(await steam.getOwnedGames(req.params['steamId']));
  });

  api.get('/players/:steamId/recent-games', async (req, res) => {
    cache(res).json(await steam.getRecentlyPlayedGames(req.params['steamId']));
  });

  api.get('/players/:steamId/games/:appId/achievements', async (req, res) => {
    cache(res).json(await steam.getPlayerGameAchievements(req.params['steamId'], Number(req.params['appId'])));
  });

  api.get('/players/:steamId/games/:appId/progress', async (req, res) => {
    // Not cached: the crawler only asks when it needs fresh numbers (a game was just played).
    res
      .set('Cache-Control', 'no-store')
      .json(await steam.getPlayerGameProgress(req.params['steamId'], Number(req.params['appId'])));
  });

  // Metadata for up to MAX_METADATA_APP_IDS games: /games/metadata?appIds=400,620
  api.get('/games/metadata', async (req, res) => {
    if (!metadata) {
      throw new GameMetadataError(
        'Game metadata is not configured: set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET for the API.',
        501
      );
    }
    const raw = typeof req.query['appIds'] === 'string' ? req.query['appIds'] : '';
    const appIds = raw.split(',').filter(Boolean).map(Number);
    if (appIds.length === 0 || appIds.length > MAX_METADATA_APP_IDS) {
      throw new GameMetadataError(`Pass 1 to ${MAX_METADATA_APP_IDS} Steam app ids as ?appIds=1,2,3.`, 400);
    }
    // Not cached: clients keep their own cache and only ask for games they don't have (or a refresh).
    res.set('Cache-Control', 'no-store').json(await metadata.getMetadata(appIds));
  });

  app.use('/api', api);
  app.use((_req, res) => {
    res.status(404).json({ status: 404, message: 'Not found.' } satisfies SteamApiErrorBody);
  });
  app.use(errorHandler);
  return app;
}

function cache(res: express.Response): express.Response {
  return res.set('Cache-Control', `public, max-age=${CACHE_SECONDS}`);
}

function cors(allowed: string[]): RequestHandler {
  const any = allowed.includes('*');
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (any) {
      res.set('Access-Control-Allow-Origin', '*');
    } else if (origin && allowed.includes(origin)) {
      res.set('Access-Control-Allow-Origin', origin).set('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, OPTIONS').set('Access-Control-Allow-Headers', 'Content-Type');
      res.sendStatus(204);
      return;
    }
    next();
  };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Express spots error handlers by their 4 parameters.
const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof SteamWebApiError || err instanceof GameMetadataError) {
    res.status(err.status).json({ status: err.status, message: err.message } satisfies SteamApiErrorBody);
    return;
  }
  console.error(err);
  res.status(500).json({ status: 500, message: 'Something went wrong.' } satisfies SteamApiErrorBody);
};
