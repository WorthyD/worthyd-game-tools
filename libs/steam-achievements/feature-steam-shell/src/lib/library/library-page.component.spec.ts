import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameProgress, OwnedGame } from '@steam-achievements/models';
import { providePageTesting, TEST_STEAM_ID } from '../testing';
import { filterGames, LibraryFilters, LibraryPageComponent, sortGames } from './library-page.component';

function game(appId: number, name: string, playtimeMinutes: number, lastPlayedAt?: number): OwnedGame {
  return {
    appId,
    name,
    iconUrl: null,
    headerImageUrl: `${appId}.jpg`,
    playtimeMinutes,
    playtimeTwoWeeksMinutes: 0,
    lastPlayedAt,
    hasCommunityVisibleStats: true
  };
}

function progress(appId: number, unlockedCount: number, totalCount: number): GameProgress {
  return {
    appId,
    hasAchievements: totalCount > 0,
    unlockedCount,
    totalCount,
    percentComplete: totalCount ? Math.round((unlockedCount / totalCount) * 100) : 0
  };
}

const games = [
  game(1, 'Portal', 300, 10),
  game(2, 'Dota 2', 9000, 5),
  game(3, 'Celeste', 50, 20),
  game(4, 'Factorio', 10)
];
// Portal complete, Celeste half done, Dota 2 has no achievements, Factorio not checked yet.
const known: Record<number, GameProgress> = { 1: progress(1, 10, 10), 2: progress(2, 0, 0), 3: progress(3, 5, 10) };
const noFilters: LibraryFilters = { search: '', hideCompleted: false, hideWithoutAchievements: false };
const names = (list: OwnedGame[]) => list.map((g) => g.name);

describe('library helpers', () => {
  it('filters by name, ignoring case', () => {
    expect(names(filterGames(games, { ...noFilters, search: ' por ' }))).toEqual(['Portal']);
    expect(filterGames(games, noFilters)).toHaveLength(4);
  });

  it('hides completed games and games without achievements, keeping unchecked ones', () => {
    expect(names(filterGames(games, { ...noFilters, hideCompleted: true }, known))).toEqual([
      'Dota 2',
      'Celeste',
      'Factorio'
    ]);
    expect(names(filterGames(games, { ...noFilters, hideWithoutAchievements: true }, known))).toEqual([
      'Portal',
      'Celeste',
      'Factorio'
    ]);
  });

  it.each([
    ['most-played', ['Dota 2', 'Portal', 'Celeste', 'Factorio']],
    ['recent', ['Celeste', 'Portal', 'Dota 2', 'Factorio']],
    ['name', ['Celeste', 'Dota 2', 'Factorio', 'Portal']],
    ['progress', ['Portal', 'Celeste', 'Dota 2', 'Factorio']]
  ] as const)('sorts by %s', (sort, expected) => {
    expect(names(sortGames(games, sort, known))).toEqual(expected);
  });
});

describe('LibraryPageComponent', () => {
  afterEach(() => localStorage.clear());

  it("loads the games, then crawls each one's progress in the background", async () => {
    TestBed.configureTestingModule({ providers: providePageTesting() });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LibraryPageComponent);
    fixture.detectChanges();

    http.expectOne(`/api/players/${TEST_STEAM_ID}/games`).flush(games.slice(0, 2));
    await fixture.whenStable();
    fixture.detectChanges();
    // Let the store read the (empty) cache and queue the crawl.
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('2 of 2 games');
    expect(el.textContent).toContain('Checking achievement progress… 0 of 2');

    http.expectOne(`/api/players/${TEST_STEAM_ID}/games/1/progress`).flush(progress(1, 3, 4));
    http.expectOne(`/api/players/${TEST_STEAM_ID}/games/2/progress`).flush(progress(2, 0, 0));
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    expect(el.textContent).not.toContain('Checking achievement progress');
    expect(el.textContent).toContain('3 of 4 achievements');
    expect(el.textContent).toContain('No achievements');
    http.verify();
  });
});
