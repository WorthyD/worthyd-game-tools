/** Raw Steam Web API response shapes: only the fields this app reads. */

export interface RawResolveVanityUrlResponse {
  response: { success: number; steamid?: string; message?: string };
}

export interface RawPlayerSummary {
  steamid: string;
  communityvisibilitystate: number;
  personaname: string;
  profileurl: string;
  avatarfull: string;
  realname?: string;
  loccountrycode?: string;
}

export interface RawPlayerSummariesResponse {
  response: { players: RawPlayerSummary[] };
}

export interface RawOwnedGame {
  appid: number;
  name?: string;
  playtime_forever: number;
  playtime_2weeks?: number;
  img_icon_url?: string;
  has_community_visible_stats?: boolean;
  rtime_last_played?: number;
}

export interface RawOwnedGamesResponse {
  response: { game_count?: number; games?: RawOwnedGame[] };
}

export interface RawPlayerAchievement {
  apiname: string;
  achieved: number;
  unlocktime: number;
}

export interface RawPlayerAchievementsResponse {
  playerstats: {
    steamID?: string;
    gameName?: string;
    achievements?: RawPlayerAchievement[];
    success: boolean;
    error?: string;
  };
}

export interface RawSchemaAchievement {
  name: string;
  displayName: string;
  hidden: number;
  description?: string;
  icon: string;
  icongray: string;
}

export interface RawGameSchemaResponse {
  game?: {
    gameName?: string;
    availableGameStats?: { achievements?: RawSchemaAchievement[] };
  };
}

export interface RawGlobalAchievementPercentagesResponse {
  achievementpercentages?: { achievements?: { name: string; percent: number | string }[] };
}
