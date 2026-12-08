import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameAchievement, PlayerGameAchievements } from '@steam-achievements/models';
import { providePageTesting, TEST_STEAM_ID } from '../testing';
import { filterAchievements, GameDetailPageComponent } from './game-detail-page.component';

function achievement(apiName: string, achieved: boolean, globalPercent?: number): GameAchievement {
  return { apiName, displayName: apiName, iconUrl: '', iconGrayUrl: '', hidden: false, achieved, globalPercent };
}

const achievements = [
  achievement('common-locked', false, 80),
  achievement('rare-unlocked', true, 2),
  achievement('rare-locked', false, 1),
  achievement('common-unlocked', true, 90)
];

describe('filterAchievements', () => {
  it('puts unlocked first, rarest first within each group', () => {
    expect(filterAchievements(achievements, 'all').map((a) => a.apiName)).toEqual([
      'rare-unlocked',
      'common-unlocked',
      'rare-locked',
      'common-locked'
    ]);
  });

  it('filters locked and unlocked', () => {
    expect(filterAchievements(achievements, 'locked').every((a) => !a.achieved)).toBe(true);
    expect(filterAchievements(achievements, 'unlocked').every((a) => a.achieved)).toBe(true);
  });
});

describe('GameDetailPageComponent', () => {
  afterEach(() => localStorage.clear());

  it("loads the game's achievements for the route's app id", async () => {
    TestBed.configureTestingModule({ providers: providePageTesting() });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(GameDetailPageComponent);
    fixture.componentRef.setInput('appId', '400');
    fixture.detectChanges();

    const body: PlayerGameAchievements = {
      steamId: TEST_STEAM_ID,
      appId: 400,
      gameName: 'Portal',
      unlockedCount: 2,
      totalCount: 4,
      percentComplete: 50,
      achievements
    };
    http.expectOne(`/api/players/${TEST_STEAM_ID}/games/400/achievements`).flush(body);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toBe('Portal');
    expect(el.textContent).toContain('2 of 4 achievements');
    expect(el.querySelectorAll('lib-achievement-item')).toHaveLength(4);
    http.verify();
  });
});
