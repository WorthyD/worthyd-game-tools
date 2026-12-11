/**
 * Shapes shared by the Steam achievements proxy API and every client app (web, mobile, desktop).
 * The API maps raw Steam Web API responses into these, so clients never see Steam's own formats.
 */

/** A 64-bit Steam id. Kept as a string because it doesn't fit in a JavaScript number. */
export type SteamId = string;

export interface SteamPlayer {
  steamId: SteamId;
  personaName: string;
  profileUrl: string;
  avatarUrl: string;
  /** False when the profile (and so its games and achievements) is private. */
  isPublic: boolean;
  realName?: string;
  countryCode?: string;
}

export interface ResolvedSteamId {
  steamId: SteamId;
}

export interface OwnedGame {
  appId: number;
  name: string;
  iconUrl: string | null;
  headerImageUrl: string;
  playtimeMinutes: number;
  playtimeTwoWeeksMinutes: number;
  /** Unix time in seconds, when Steam reports it. */
  lastPlayedAt?: number;
  hasCommunityVisibleStats: boolean;
}

export interface GameAchievement {
  apiName: string;
  displayName: string;
  description?: string;
  iconUrl: string;
  iconGrayUrl: string;
  hidden: boolean;
  achieved: boolean;
  /** Unix time in seconds; set only when achieved. */
  unlockedAt?: number;
  /** Share of all players who unlocked it, 0 to 100. */
  globalPercent?: number;
}

export interface PlayerGameAchievements {
  steamId: SteamId;
  appId: number;
  gameName: string;
  unlockedCount: number;
  totalCount: number;
  /** Whole-number percentage, 0 to 100. */
  percentComplete: number;
  achievements: GameAchievement[];
}

/**
 * A player's achievement progress in one game, without the achievement list. Cheap to fetch (one
 * Steam call), so the library can crawl it for every game.
 */
export interface GameProgress {
  appId: number;
  /** False when the game has no achievements (or no stats), so it has no progress to show. */
  hasAchievements: boolean;
  unlockedCount: number;
  totalCount: number;
  /** Whole-number percentage, 0 to 100. */
  percentComplete: number;
  /**
   * Global unlock rate (0 to 100) of the rarest achievement the player has unlocked in this game.
   * Missing when nothing is unlocked or Steam's global rates were unavailable.
   */
  rarestUnlockedPercent?: number;
  /**
   * Mean of the game's global unlock rates, 0 to 100: how much of the game the average player has
   * completed. Missing when Steam's global rates were unavailable.
   */
  globalAveragePercent?: number;
  /** Median of the game's global unlock rates, 0 to 100. */
  globalMedianPercent?: number;
  /** Global unlock rate of the game's rarest achievement, 0 to 100, whether or not the player has it. */
  globalRarestPercent?: number;
  /**
   * True once the proxy has asked Steam for the game's global unlock rates, even if Steam had none.
   * Cached progress without it is checked once more; with it, the game waits until it's played again.
   */
  globalRatesFetched?: boolean;
  /**
   * True when Steam refused this game's achievements for the player (HTTP 403), for example a game
   * that is no longer in their library. Treated like a game without achievements.
   */
  unavailable?: boolean;
}

/**
 * Achievement stats across a whole library. Like Steam's own "average game completion rate", the
 * average and median only count games with at least one achievement unlocked.
 */
export interface LibraryStats {
  /** Games with at least one achievement unlocked: the games the average and median cover. */
  startedGames: number;
  /** Mean completion of the started games, 0 to 100 (not rounded). */
  averagePercent: number;
  /** Median completion of the started games, 0 to 100 (not rounded). */
  medianPercent: number;
  /** The rarest achievement unlocked in any game, by global unlock rate. */
  rarest?: { appId: number; gameName: string; percent: number };
}

/** How long a game takes to beat, from player submissions. Times are in seconds; any may be missing. */
export interface TimeToBeat {
  /** Rushing through the main story. */
  hastilySeconds?: number;
  /** Main story plus some extras. */
  normallySeconds?: number;
  /** Everything, to 100%. */
  completelySeconds?: number;
  /** Player submissions behind the times. */
  submissions?: number;
}

/**
 * Extra facts about a game from sources other than Steam (IGDB for now), keyed by Steam app id. A
 * field is missing when no source knew it.
 */
export interface GameMetadata {
  appId: number;
  /** Sources that answered for this game, even with nothing, e.g. ['igdb']. */
  sources: string[];
  igdbId?: number;
  timeToBeat?: TimeToBeat;
}

/** How the library is ordered. */
export type LibrarySort =
  | 'most-played'
  | 'recent'
  | 'progress'
  | 'global-average'
  | 'time-to-beat'
  | 'time-to-100'
  | 'name';

export type SortDirection = 'asc' | 'desc';

/** Kinds of game the library can hide. */
export type LibraryHideFilter = 'completed' | 'no-achievements' | 'nothing-unlocked';

/** The library's sort, filters and pinned games, remembered between visits. */
export interface LibraryPreferences {
  sort: LibrarySort;
  direction: SortDirection;
  hide: LibraryHideFilter[];
  /** App ids of pinned games, which always sort to the top. */
  pinned: number[];
}

/** Error body the proxy API returns for any failed request. */
export interface SteamApiErrorBody {
  status: number;
  message: string;
}
