import {
  GameAchievement,
  GameProgress,
  OwnedGame,
  PlayerGameAchievements,
  SteamPlayer
} from '@steam-achievements/models';
import {
  RawGameSchemaResponse,
  RawGlobalAchievementPercentagesResponse,
  RawOwnedGame,
  RawPlayerAchievementsResponse,
  RawPlayerSummary
} from './steam-web-api.types';

/** Steam's "public" community visibility state. */
const PUBLIC_VISIBILITY = 3;

export function toSteamPlayer(raw: RawPlayerSummary): SteamPlayer {
  return {
    steamId: raw.steamid,
    personaName: raw.personaname,
    profileUrl: raw.profileurl,
    avatarUrl: raw.avatarfull,
    isPublic: raw.communityvisibilitystate === PUBLIC_VISIBILITY,
    realName: raw.realname,
    countryCode: raw.loccountrycode
  };
}

export function toOwnedGame(raw: RawOwnedGame): OwnedGame {
  return {
    appId: raw.appid,
    name: raw.name ?? `App ${raw.appid}`,
    iconUrl: raw.img_icon_url
      ? `https://media.steampowered.com/steamcommunity/public/images/apps/${raw.appid}/${raw.img_icon_url}.jpg`
      : null,
    headerImageUrl: `https://cdn.cloudflare.steamstatic.com/steam/apps/${raw.appid}/header.jpg`,
    playtimeMinutes: raw.playtime_forever,
    playtimeTwoWeeksMinutes: raw.playtime_2weeks ?? 0,
    lastPlayedAt: raw.rtime_last_played || undefined,
    hasCommunityVisibleStats: raw.has_community_visible_stats ?? false
  };
}

/**
 * Joins a player's unlock state with the game's schema (names, icons) and global unlock rates.
 * Achievements are listed in schema order.
 */
export function toPlayerGameAchievements(
  steamId: string,
  appId: number,
  player: RawPlayerAchievementsResponse,
  schema: RawGameSchemaResponse,
  global: RawGlobalAchievementPercentagesResponse
): PlayerGameAchievements {
  const unlocked = new Map((player.playerstats.achievements ?? []).map((a) => [a.apiname, a]));
  const percents = new Map((global.achievementpercentages?.achievements ?? []).map((a) => [a.name, Number(a.percent)]));

  const achievements: GameAchievement[] = (schema.game?.availableGameStats?.achievements ?? []).map((s) => {
    const state = unlocked.get(s.name);
    const achieved = state?.achieved === 1;
    const percent = percents.get(s.name);
    return {
      apiName: s.name,
      displayName: s.displayName,
      description: s.description,
      iconUrl: s.icon,
      iconGrayUrl: s.icongray,
      hidden: s.hidden === 1,
      achieved,
      unlockedAt: achieved && state?.unlocktime ? state.unlocktime : undefined,
      globalPercent: percent !== undefined && Number.isFinite(percent) ? percent : undefined
    };
  });

  const unlockedCount = achievements.filter((a) => a.achieved).length;
  const totalCount = achievements.length;
  return {
    steamId,
    appId,
    gameName: player.playerstats.gameName ?? schema.game?.gameName ?? `App ${appId}`,
    unlockedCount,
    totalCount,
    percentComplete: totalCount === 0 ? 0 : Math.round((unlockedCount / totalCount) * 100),
    achievements
  };
}

/**
 * Counts a player's unlocked achievements for one game. With the game's global unlock rates it also
 * finds the rarest achievement the player has unlocked and the average and median unlock rates.
 */
export function toGameProgress(
  appId: number,
  player: RawPlayerAchievementsResponse,
  global?: RawGlobalAchievementPercentagesResponse
): GameProgress {
  const achievements = player.playerstats.achievements ?? [];
  const totalCount = achievements.length;
  const unlocked = achievements.filter((a) => a.achieved === 1);
  const unlockedCount = unlocked.length;
  const progress: GameProgress = {
    appId,
    hasAchievements: totalCount > 0,
    unlockedCount,
    totalCount,
    percentComplete: totalCount === 0 ? 0 : Math.round((unlockedCount / totalCount) * 100)
  };
  const percents = new Map(
    (global?.achievementpercentages?.achievements ?? []).map((a) => [a.name, Number(a.percent)])
  );
  const unlockedPercents = unlocked
    .map((a) => percents.get(a.apiname))
    .filter((percent): percent is number => percent !== undefined && Number.isFinite(percent));
  if (unlockedPercents.length > 0) {
    progress.rarestUnlockedPercent = Math.min(...unlockedPercents);
  }
  const allPercents = achievements
    .map((a) => percents.get(a.apiname))
    .filter((percent): percent is number => percent !== undefined && Number.isFinite(percent));
  if (allPercents.length > 0) {
    progress.globalAveragePercent = allPercents.reduce((sum, percent) => sum + percent, 0) / allPercents.length;
    progress.globalMedianPercent = median(allPercents);
    progress.globalRarestPercent = Math.min(...allPercents);
  }
  return progress;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
