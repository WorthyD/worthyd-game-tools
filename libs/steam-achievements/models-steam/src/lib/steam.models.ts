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
   * True when Steam refused this game's achievements for the player (HTTP 403), for example a game
   * that is no longer in their library. Treated like a game without achievements.
   */
  unavailable?: boolean;
}

/** Error body the proxy API returns for any failed request. */
export interface SteamApiErrorBody {
  status: number;
  message: string;
}
