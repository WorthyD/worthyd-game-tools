import { OwnedGame } from '@steam-achievements/models';
import { CachedGameProgress } from './game-progress-cache';

/**
 * Whether a game's progress has to be fetched: never checked yet, without the game's global unlock
 * rates, or played since it was last checked. Steam only changes achievements while you play, so nothing else triggers a refresh.
 */
export function needsProgressRefresh(game: OwnedGame, cached: CachedGameProgress | undefined): boolean {
  if (!cached) {
    return true;
  }
  // Cached before the proxy fetched global unlock rates: check once more. A game Steam had no global
  // rates for is marked fetched too, so it isn't re-checked on every visit.
  if (cached.hasAchievements && !cached.globalRatesFetched) {
    return true;
  }
  return (game.lastPlayedAt ?? 0) > cached.checkedAt;
}

/** Most recently played first, so the games people care about fill in first. */
export function crawlOrder(a: OwnedGame, b: OwnedGame): number {
  return (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0) || b.playtimeMinutes - a.playtimeMinutes;
}

export function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** Middle value of a list; the mean of the two middle values for an even count. */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
