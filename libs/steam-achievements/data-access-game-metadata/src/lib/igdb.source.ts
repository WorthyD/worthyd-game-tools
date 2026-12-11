import { TimeToBeat } from '@steam-achievements/models';
import { createRateLimiter, RateLimiter } from '@worthyd/shared/utils/rate-limiter';
import { GameMetadataError, GameMetadataPatch, GameMetadataSource } from './game-metadata-source';

export const IGDB_API_BASE_URL = 'https://api.igdb.com/v4';
export const TWITCH_TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
/** IGDB allows 4 requests a second per app. */
export const IGDB_DEFAULT_REQUESTS_PER_SECOND = 4;
/** IGDB's external game source id for Steam (external_games.external_game_source). */
export const IGDB_STEAM_SOURCE = 1;
/** Most records IGDB returns for one query. */
const IGDB_MAX_LIMIT = 500;
/** Renew the access token this long before it expires. */
const TOKEN_MARGIN_MS = 60_000;

export interface IgdbSourceOptions {
  /** Twitch application credentials (IGDB uses Twitch accounts). Server-side only. */
  clientId: string;
  clientSecret: string;
  /** Throttle for every IGDB call. Defaults to IGDB's limit, 4 a second. */
  limiter?: RateLimiter;
  apiBaseUrl?: string;
  tokenUrl?: string;
  /** Injected for tests. */
  fetchFn?: typeof fetch;
  now?: () => number;
}

interface RawExternalGame {
  game?: number;
  uid?: string;
}

interface RawTimeToBeat {
  game_id?: number;
  hastily?: number;
  normally?: number;
  completely?: number;
  count?: number;
}

/**
 * Time to beat from IGDB: Steam app ids are matched to IGDB games through external_games, then
 * game_time_to_beats gives the times. Two throttled IGDB queries per batch of up to 500 games.
 */
export class IgdbMetadataSource implements GameMetadataSource {
  readonly name = 'igdb';
  private readonly limiter: RateLimiter;
  private readonly fetchFn: typeof fetch;
  private readonly now: () => number;
  private token: { value: string; expiresAt: number } | undefined;

  constructor(private readonly options: IgdbSourceOptions) {
    if (!options.clientId || !options.clientSecret) {
      throw new Error('IGDB needs a Twitch client id and secret.');
    }
    this.limiter = options.limiter ?? createRateLimiter({ requestsPerSecond: IGDB_DEFAULT_REQUESTS_PER_SECOND });
    this.fetchFn = options.fetchFn ?? fetch;
    this.now = options.now ?? Date.now;
  }

  async fetch(appIds: number[]): Promise<Map<number, GameMetadataPatch>> {
    const result = new Map<number, GameMetadataPatch>();
    for (const batch of chunk(appIds, IGDB_MAX_LIMIT)) {
      const externals = await this.query<RawExternalGame[]>(
        'external_games',
        `fields game,uid; where external_game_source = ${IGDB_STEAM_SOURCE} & uid = (${batch
          .map((id) => `"${id}"`)
          .join(',')}); limit ${IGDB_MAX_LIMIT};`
      );
      const igdbIdByAppId = new Map<number, number>();
      for (const external of externals) {
        const appId = Number(external.uid);
        if (external.game && batch.includes(appId) && !igdbIdByAppId.has(appId)) {
          igdbIdByAppId.set(appId, external.game);
        }
      }
      if (igdbIdByAppId.size === 0) {
        continue;
      }

      const times = await this.query<RawTimeToBeat[]>(
        'game_time_to_beats',
        `fields game_id,hastily,normally,completely,count; where game_id = (${[...new Set(igdbIdByAppId.values())].join(
          ','
        )}); limit ${IGDB_MAX_LIMIT};`
      );
      const timeByGame = new Map(times.filter((t) => t.game_id).map((t) => [t.game_id as number, toTimeToBeat(t)]));
      for (const [appId, igdbId] of igdbIdByAppId) {
        result.set(appId, { igdbId, timeToBeat: timeByGame.get(igdbId) });
      }
    }
    return result;
  }

  /** One throttled Apicalypse query; renews the token once if IGDB says it's no longer valid. */
  private async query<T>(endpoint: string, body: string, retried = false): Promise<T> {
    const token = await this.accessToken();
    const response = await this.limiter.schedule(() =>
      this.fetchFn(`${this.options.apiBaseUrl ?? IGDB_API_BASE_URL}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Client-ID': this.options.clientId,
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'text/plain'
        },
        body
      })
    );
    if (response.ok) {
      return (await response.json()) as T;
    }
    if (response.status === 401 && !retried) {
      this.token = undefined;
      return this.query<T>(endpoint, body, true);
    }
    if (response.status === 429) {
      throw new GameMetadataError('IGDB is rate limiting requests. Try again later.', 503);
    }
    throw new GameMetadataError(`IGDB answered with status ${response.status}.`, 502);
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > this.now()) {
      return this.token.value;
    }
    const url = new URL(this.options.tokenUrl ?? TWITCH_TOKEN_URL);
    url.searchParams.set('client_id', this.options.clientId);
    url.searchParams.set('client_secret', this.options.clientSecret);
    url.searchParams.set('grant_type', 'client_credentials');
    const response = await this.fetchFn(url, { method: 'POST' });
    if (!response.ok) {
      // Never echo the credentials or Twitch's answer.
      throw new GameMetadataError('The proxy is not configured with valid IGDB (Twitch) credentials.', 502);
    }
    const body = (await response.json()) as { access_token: string; expires_in: number };
    this.token = { value: body.access_token, expiresAt: this.now() + body.expires_in * 1000 - TOKEN_MARGIN_MS };
    return this.token.value;
  }
}

function toTimeToBeat(raw: RawTimeToBeat): TimeToBeat | undefined {
  // IGDB uses 0 or a missing field for "no data".
  const positive = (value: number | undefined) => (value && value > 0 ? value : undefined);
  const time: TimeToBeat = {
    hastilySeconds: positive(raw.hastily),
    normallySeconds: positive(raw.normally),
    completelySeconds: positive(raw.completely),
    submissions: positive(raw.count)
  };
  return time.hastilySeconds || time.normallySeconds || time.completelySeconds ? time : undefined;
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
