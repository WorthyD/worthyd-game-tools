import { GameProgress, OwnedGame } from '@steam-achievements/models';
import { libraryStats } from './library-stats';

const game = (appId: number, name = `Game ${appId}`): OwnedGame => ({
  appId,
  name,
  iconUrl: null,
  headerImageUrl: '',
  playtimeMinutes: 0,
  playtimeTwoWeeksMinutes: 0,
  hasCommunityVisibleStats: true
});

const progress = (appId: number, unlockedCount: number, totalCount: number, rarest?: number): GameProgress => ({
  appId,
  hasAchievements: totalCount > 0,
  unlockedCount,
  totalCount,
  percentComplete: totalCount ? Math.round((unlockedCount / totalCount) * 100) : 0,
  rarestUnlockedPercent: rarest
});

describe('libraryStats', () => {
  it('is null until a started game has been checked', () => {
    expect(libraryStats([game(1), game(2)], { 1: progress(1, 0, 10), 2: progress(2, 0, 0) })).toBeNull();
  });

  it('averages and medians only the games with an unlock, like Steam', () => {
    const games = [game(1), game(2), game(3), game(4), game(5), game(6)];
    const stats = libraryStats(games, {
      1: progress(1, 10, 10),
      2: progress(2, 1, 4),
      3: progress(3, 1, 2),
      4: progress(4, 1, 10),
      5: progress(5, 0, 10), // not started
      6: progress(6, 0, 0) // no achievements
    });

    expect(stats?.startedGames).toBe(4);
    expect(stats?.averagePercent).toBeCloseTo((100 + 25 + 50 + 10) / 4);
    expect(stats?.medianPercent).toBeCloseTo((25 + 50) / 2);
  });

  it('takes the middle value for an odd count', () => {
    const stats = libraryStats([game(1), game(2), game(3)], {
      1: progress(1, 9, 10),
      2: progress(2, 1, 10),
      3: progress(3, 3, 10)
    });
    expect(stats?.medianPercent).toBeCloseTo(30);
  });

  it('finds the rarest unlock across games', () => {
    const stats = libraryStats([game(1, 'Portal'), game(2, 'Celeste'), game(3)], {
      1: progress(1, 2, 10, 12.5),
      2: progress(2, 5, 10, 0.4),
      3: progress(3, 1, 10)
    });
    expect(stats?.rarest).toEqual({ appId: 2, gameName: 'Celeste', percent: 0.4 });
  });

  it('ignores progress for games no longer in the library', () => {
    expect(libraryStats([game(1)], { 1: progress(1, 1, 2), 9: progress(9, 1, 100, 0.1) })).toMatchObject({
      startedGames: 1,
      rarest: undefined
    });
  });
});
