import { GameProgress, OwnedGame, PlayerGameAchievements, SteamPlayer } from '@steam-achievements/models';
import { toGameProgress, toOwnedGame, toPlayerGameAchievements, toSteamPlayer } from './steam-web-api.mappers';
import {
  RawGameSchemaResponse,
  RawGlobalAchievementPercentagesResponse,
  RawOwnedGamesResponse,
  RawPlayerAchievementsResponse,
  RawPlayerSummariesResponse,
  RawResolveVanityUrlResponse
} from './steam-web-api.types';

export const STEAM_WEB_API_BASE_URL = 'https://api.steampowered.com';

/** A 64-bit Steam id is 17 digits. */
export const STEAM_ID_PATTERN = /^\d{17}$/;

export interface SteamWebApiClientOptions {
  /** Steam Web API key. Server-side only: never send it to a client app. */
  apiKey: string;
  baseUrl?: string;
  /** Language for achievement names and descriptions. */
  language?: string;
  /** Injected for tests. Defaults to the global fetch. */
  fetchFn?: typeof fetch;
}

/** An error with the HTTP status the proxy should answer with. */
export class SteamWebApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'SteamWebApiError';
  }
}

/**
 * Thin, typed wrapper over the Steam Web API endpoints the tracker needs.
 * Returns the shared `@steam-achievements/models` shapes, never raw Steam responses.
 */
export class SteamWebApiClient {
  private readonly baseUrl: string;
  private readonly language: string;
  private readonly fetchFn: typeof fetch;

  constructor(private readonly options: SteamWebApiClientOptions) {
    if (!options.apiKey) {
      throw new Error('SteamWebApiClient needs an API key.');
    }
    this.baseUrl = options.baseUrl ?? STEAM_WEB_API_BASE_URL;
    this.language = options.language ?? 'english';
    this.fetchFn = options.fetchFn ?? fetch;
  }

  /** Turns a custom profile name (steamcommunity.com/id/<name>) into a Steam id. */
  async resolveVanityUrl(vanityName: string): Promise<string> {
    const body = await this.get<RawResolveVanityUrlResponse>('ISteamUser/ResolveVanityURL/v1', {
      vanityurl: vanityName
    });
    if (body.response.success !== 1 || !body.response.steamid) {
      throw new SteamWebApiError(`No Steam profile is named "${vanityName}".`, 404);
    }
    return body.response.steamid;
  }

  async getPlayerSummary(steamId: string): Promise<SteamPlayer> {
    assertSteamId(steamId);
    const body = await this.get<RawPlayerSummariesResponse>('ISteamUser/GetPlayerSummaries/v2', {
      steamids: steamId
    });
    const player = body.response.players[0];
    if (!player) {
      throw new SteamWebApiError(`No Steam profile has the id ${steamId}.`, 404);
    }
    return toSteamPlayer(player);
  }

  /** Owned games, most played first. Empty when the profile's game details are private. */
  async getOwnedGames(steamId: string): Promise<OwnedGame[]> {
    assertSteamId(steamId);
    const body = await this.get<RawOwnedGamesResponse>('IPlayerService/GetOwnedGames/v1', {
      steamid: steamId,
      include_appinfo: '1',
      include_played_free_games: '1'
    });
    return (body.response.games ?? []).map(toOwnedGame).sort((a, b) => b.playtimeMinutes - a.playtimeMinutes);
  }

  async getRecentlyPlayedGames(steamId: string): Promise<OwnedGame[]> {
    assertSteamId(steamId);
    const body = await this.get<RawOwnedGamesResponse>('IPlayerService/GetRecentlyPlayedGames/v1', {
      steamid: steamId
    });
    return (body.response.games ?? []).map(toOwnedGame);
  }

  /** A player's achievements for one game, joined with names, icons and global unlock rates. */
  async getPlayerGameAchievements(steamId: string, appId: number): Promise<PlayerGameAchievements> {
    assertSteamId(steamId);
    assertAppId(appId);
    const [player, schema, global] = await Promise.all([
      this.get<RawPlayerAchievementsResponse>('ISteamUserStats/GetPlayerAchievements/v1', {
        steamid: steamId,
        appid: String(appId),
        l: this.language
      }),
      this.get<RawGameSchemaResponse>('ISteamUserStats/GetSchemaForGame/v2', {
        appid: String(appId),
        l: this.language
      }),
      this.get<RawGlobalAchievementPercentagesResponse>(
        'ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2',
        { gameid: String(appId) },
        false
      )
    ]);
    return toPlayerGameAchievements(steamId, appId, player, schema, global);
  }

  /**
   * Unlocked and total achievement counts for one game: a single Steam call, for crawling a whole
   * library. A game without achievements or stats comes back with `hasAchievements: false`.
   */
  async getPlayerGameProgress(steamId: string, appId: number): Promise<GameProgress> {
    assertSteamId(steamId);
    assertAppId(appId);
    try {
      const player = await this.get<RawPlayerAchievementsResponse>('ISteamUserStats/GetPlayerAchievements/v1', {
        steamid: steamId,
        appid: String(appId)
      });
      const hasAchievements = (player.playerstats.achievements ?? []).length > 0;
      // Global unlock rates need no key; only fetched for games with achievements, and a failure
      // there still leaves the counts.
      const global = hasAchievements
        ? await this.get<RawGlobalAchievementPercentagesResponse>(
            'ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2',
            { gameid: String(appId) },
            false
          ).catch(() => undefined)
        : undefined;
      const progress = toGameProgress(appId, player, global);
      return hasAchievements ? { ...progress, globalRatesFetched: true } : progress;
    } catch (error) {
      // Steam answers 400 "Requested app has no stats" for games without achievements.
      if (error instanceof SteamWebApiError && error.status === 400) {
        return toGameProgress(appId, { playerstats: { success: false } });
      }
      throw error;
    }
  }

  private async get<T>(path: string, params: Record<string, string>, withKey = true): Promise<T> {
    const url = new URL(`${this.baseUrl}/${path}/`);
    if (withKey) {
      url.searchParams.set('key', this.options.apiKey);
    }
    for (const [name, value] of Object.entries(params)) {
      url.searchParams.set(name, value);
    }

    const response = await this.fetchFn(url, { headers: { accept: 'application/json' } });
    if (response.ok) {
      return (await response.json()) as T;
    }

    // GetPlayerAchievements answers 400/403 with a JSON reason, e.g. "Profile is not public".
    const reason = await readSteamError(response);
    if (response.status === 403) {
      throw new SteamWebApiError(reason ?? 'This Steam profile is private.', 403);
    }
    if (response.status === 400) {
      throw new SteamWebApiError(reason ?? 'Steam rejected the request.', 400);
    }
    if (response.status === 401) {
      // Never echo the key or Steam's response for an auth failure.
      throw new SteamWebApiError('The proxy is not configured with a valid Steam API key.', 502);
    }
    if (response.status === 429) {
      throw new SteamWebApiError('Steam is rate limiting requests. Try again later.', 503);
    }
    throw new SteamWebApiError(`Steam answered with status ${response.status}.`, 502);
  }
}

function assertSteamId(steamId: string): void {
  if (!STEAM_ID_PATTERN.test(steamId)) {
    throw new SteamWebApiError('A Steam id is 17 digits.', 400);
  }
}

function assertAppId(appId: number): void {
  if (!Number.isInteger(appId) || appId <= 0) {
    throw new SteamWebApiError('The app id must be a positive whole number.', 400);
  }
}

async function readSteamError(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as Partial<RawPlayerAchievementsResponse>;
    return body.playerstats?.error;
  } catch {
    return undefined;
  }
}
