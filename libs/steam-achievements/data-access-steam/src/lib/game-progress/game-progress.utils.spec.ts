import { OwnedGame } from '@steam-achievements/models';
import { CachedGameProgress } from './game-progress-cache';
import { crawlOrder, needsProgressRefresh } from './game-progress.utils';

const game = (appId: number, lastPlayedAt?: number, playtimeMinutes = 0): OwnedGame => ({
  appId,
  name: `Game ${appId}`,
  iconUrl: null,
  headerImageUrl: '',
  playtimeMinutes,
  playtimeTwoWeeksMinutes: 0,
  lastPlayedAt,
  hasCommunityVisibleStats: true
});

const cached = (checkedAt: number): CachedGameProgress => ({
  appId: 1,
  hasAchievements: true,
  unlockedCount: 1,
  totalCount: 2,
  percentComplete: 50,
  checkedAt,
  rarityChecked: true
});

describe('needsProgressRefresh', () => {
  it('fetches games never checked', () => {
    expect(needsProgressRefresh(game(1, 100), undefined)).toBe(true);
  });

  it('refetches only games played since their last check', () => {
    expect(needsProgressRefresh(game(1, 200), cached(100))).toBe(true);
    expect(needsProgressRefresh(game(1, 100), cached(200))).toBe(false);
    expect(needsProgressRefresh(game(1, undefined), cached(200))).toBe(false);
  });

  it('checks once more a game cached before the rarest unlock was tracked', () => {
    expect(needsProgressRefresh(game(1, 100), { ...cached(200), rarityChecked: undefined })).toBe(true);
    expect(needsProgressRefresh(game(1, 100), { ...cached(200), rarityChecked: undefined, unlockedCount: 0 })).toBe(
      false
    );
  });
});

describe('crawlOrder', () => {
  it('checks recently played games first, then most played', () => {
    const games = [game(1, 10, 5), game(2, 30), game(3, undefined, 900), game(4, undefined, 50)];
    expect(games.sort(crawlOrder).map((g) => g.appId)).toEqual([2, 1, 3, 4]);
  });
});
