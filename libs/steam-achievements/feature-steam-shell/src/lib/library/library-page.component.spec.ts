import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OwnedGame } from '@steam-achievements/models';
import { providePageTesting, TEST_STEAM_ID } from '../testing';
import { filterGames, LibraryPageComponent, sortGames } from './library-page.component';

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

const games = [game(1, 'Portal', 300, 10), game(2, 'Dota 2', 9000, 5), game(3, 'Celeste', 50, 20)];

describe('library helpers', () => {
  it('filters by name, ignoring case', () => {
    expect(filterGames(games, ' por ').map((g) => g.name)).toEqual(['Portal']);
    expect(filterGames(games, '')).toHaveLength(3);
  });

  it.each([
    ['most-played', ['Dota 2', 'Portal', 'Celeste']],
    ['recent', ['Celeste', 'Portal', 'Dota 2']],
    ['name', ['Celeste', 'Dota 2', 'Portal']]
  ] as const)('sorts by %s', (sort, expected) => {
    expect(sortGames(games, sort).map((g) => g.name)).toEqual(expected);
  });
});

describe('LibraryPageComponent', () => {
  afterEach(() => localStorage.clear());

  it("loads the tracked profile's games", async () => {
    TestBed.configureTestingModule({ providers: providePageTesting() });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LibraryPageComponent);
    fixture.detectChanges();

    http.expectOne(`/api/players/${TEST_STEAM_ID}/games`).flush(games);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('3 of 3 games');
    expect(el.querySelectorAll('lib-game-card')).toHaveLength(3);
    http.verify();
  });
});
