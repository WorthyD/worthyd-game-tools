import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameMetadata, GameProgress, OwnedGame } from '@steam-achievements/models';
import { providePageTesting, TEST_STEAM_ID } from '../testing';
import {
  filterGames,
  LibraryFilters,
  LibraryPageComponent,
  sortDirectionLabel,
  sortGames
} from './library-page.component';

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
const noFilters: LibraryFilters = { search: '', hide: [] };
const names = (list: OwnedGame[]) => list.map((g) => g.name);

describe('library helpers', () => {
  it('filters by name, ignoring case', () => {
    expect(names(filterGames(games, { ...noFilters, search: ' por ' }))).toEqual(['Portal']);
    expect(filterGames(games, noFilters)).toHaveLength(4);
  });

  it('hides completed games, games without achievements and games with nothing unlocked', () => {
    const withUnstarted = { ...known, 4: progress(4, 0, 30) };
    expect(names(filterGames(games, { ...noFilters, hide: ['completed'] }, known))).toEqual([
      'Dota 2',
      'Celeste',
      'Factorio'
    ]);
    expect(names(filterGames(games, { ...noFilters, hide: ['no-achievements'] }, known))).toEqual([
      'Portal',
      'Celeste',
      'Factorio'
    ]);
    expect(names(filterGames(games, { ...noFilters, hide: ['nothing-unlocked'] }, withUnstarted))).toEqual([
      'Portal',
      'Dota 2',
      'Celeste'
    ]);
  });

  it('keeps unchecked games whatever is hidden', () => {
    const all: LibraryFilters = { search: '', hide: ['completed', 'no-achievements', 'nothing-unlocked'] };
    expect(names(filterGames(games, all, known))).toEqual(['Celeste', 'Factorio']);
  });

  it.each([
    ['most-played', 'desc', ['Dota 2', 'Portal', 'Celeste', 'Factorio']],
    ['most-played', 'asc', ['Factorio', 'Celeste', 'Portal', 'Dota 2']],
    ['recent', 'desc', ['Celeste', 'Portal', 'Dota 2', 'Factorio']],
    // Never played (Factorio) stays last either way.
    ['recent', 'asc', ['Dota 2', 'Portal', 'Celeste', 'Factorio']],
    ['name', 'asc', ['Celeste', 'Dota 2', 'Factorio', 'Portal']],
    ['name', 'desc', ['Portal', 'Factorio', 'Dota 2', 'Celeste']],
    ['progress', 'desc', ['Portal', 'Celeste', 'Dota 2', 'Factorio']],
    ['progress', 'asc', ['Celeste', 'Portal', 'Dota 2', 'Factorio']]
  ] as const)('sorts by %s %s', (sort, direction, expected) => {
    expect(names(sortGames(games, { sort, direction }, known))).toEqual(expected);
  });

  it('sorts by global average, games without one last', () => {
    const rated = {
      ...known,
      1: { ...known[1], globalAveragePercent: 12 },
      3: { ...known[3], globalAveragePercent: 40 }
    };
    expect(names(sortGames(games, { sort: 'global-average', direction: 'desc' }, rated))).toEqual([
      'Celeste',
      'Portal',
      'Dota 2',
      'Factorio'
    ]);
    expect(names(sortGames(games, { sort: 'global-average', direction: 'asc' }, rated)).slice(0, 2)).toEqual([
      'Portal',
      'Celeste'
    ]);
  });

  it('sorts by time to beat and time to 100%, games without a time last', () => {
    const times: Record<number, GameMetadata> = {
      1: { appId: 1, sources: ['igdb'], timeToBeat: { normallySeconds: 30_000, completelySeconds: 40_000 } },
      2: { appId: 2, sources: ['igdb'], timeToBeat: { normallySeconds: 10_000 } },
      3: { appId: 3, sources: ['igdb'], timeToBeat: { normallySeconds: 20_000, completelySeconds: 90_000 } }
    };
    expect(names(sortGames(games, { sort: 'time-to-beat', direction: 'asc' }, known, times))).toEqual([
      'Dota 2',
      'Celeste',
      'Portal',
      'Factorio'
    ]);
    expect(names(sortGames(games, { sort: 'time-to-100', direction: 'desc' }, known, times))).toEqual([
      'Celeste',
      'Portal',
      'Dota 2',
      'Factorio'
    ]);
    expect(sortDirectionLabel('time-to-100', 'asc')).toBe('Shortest first');
  });

  it('puts pinned games first, in the same order', () => {
    const pinned = new Set([3, 4]);
    expect(names(sortGames(games, { sort: 'most-played', direction: 'desc', pinned }, known))).toEqual([
      'Celeste',
      'Factorio',
      'Dota 2',
      'Portal'
    ]);
    expect(names(sortGames(games, { sort: 'most-played', direction: 'asc', pinned }, known))).toEqual([
      'Factorio',
      'Celeste',
      'Portal',
      'Dota 2'
    ]);
  });

  it('labels the direction for the sort', () => {
    expect(sortDirectionLabel('name', 'asc')).toBe('A–Z');
    expect(sortDirectionLabel('recent', 'desc')).toBe('Newest first');
    expect(sortDirectionLabel('global-average', 'asc')).toBe('Low to high');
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

    http
      .expectOne((req) => req.url === '/api/games/metadata' && req.params.get('appIds') === '1,2')
      .flush([{ appId: 1, sources: ['igdb'], timeToBeat: { normallySeconds: 36_000 } }]);
    http.expectOne(`/api/players/${TEST_STEAM_ID}/games/1/progress`).flush(progress(1, 3, 4));
    http.expectOne(`/api/players/${TEST_STEAM_ID}/games/2/progress`).flush(progress(2, 0, 0));
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    expect(el.textContent).not.toContain('Checking achievement progress');
    expect(el.textContent).toContain('3 of 4 achievements');
    expect(el.textContent).toContain('No achievements');
    expect(el.textContent).toContain('10 hrs main');
    http.verify();
  });
});
