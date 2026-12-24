import { GameProgress, LibraryStats, OwnedGame } from '@steam-achievements/models';

/**
 * Average and median completion across the games the player has started (one or more achievements
 * unlocked), plus their rarest unlock. Null until at least one started game has been checked.
 */
export function libraryStats(games: OwnedGame[], progress: Record<number, GameProgress>): LibraryStats | null {
  const percents: number[] = [];
  let rarest: LibraryStats['rarest'];
  for (const game of games) {
    const p = progress[game.appId];
    if (!p?.hasAchievements || p.unlockedCount === 0) {
      continue;
    }
    percents.push((p.unlockedCount / p.totalCount) * 100);
    if (p.rarestUnlockedPercent !== undefined && (!rarest || p.rarestUnlockedPercent < rarest.percent)) {
      rarest = { appId: game.appId, gameName: game.name, percent: p.rarestUnlockedPercent };
    }
  }
  if (percents.length === 0) {
    return null;
  }
  return {
    startedGames: percents.length,
    averagePercent: percents.reduce((sum, percent) => sum + percent, 0) / percents.length,
    medianPercent: median(percents),
    rarest
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
