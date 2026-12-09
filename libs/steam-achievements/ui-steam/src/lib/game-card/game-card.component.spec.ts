import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OwnedGame } from '@steam-achievements/models';
import { GameCardComponent } from './game-card.component';

const game: OwnedGame = {
  appId: 440,
  name: 'Team Fortress 2',
  iconUrl: null,
  headerImageUrl: 'header.jpg',
  playtimeMinutes: 750,
  playtimeTwoWeeksMinutes: 30,
  hasCommunityVisibleStats: true
};

describe('GameCardComponent', () => {
  let fixture: ComponentFixture<GameCardComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GameCardComponent);
    fixture.componentRef.setInput('game', game);
    fixture.detectChanges();
  });

  it('shows the name and playtime', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Team Fortress 2');
    expect(text).toContain('12.5 hrs played');
    expect(text).toContain('30 min in the last 2 weeks');
  });

  it('says progress is pending until it is known', () => {
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Checking achievements');
  });

  it('shows achievement progress', () => {
    fixture.componentRef.setInput('progress', {
      appId: 440,
      hasAchievements: true,
      unlockedCount: 3,
      totalCount: 4,
      percentComplete: 75
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('3 of 4 achievements');
  });

  it('says when a game has no achievements', () => {
    fixture.componentRef.setInput('progress', {
      appId: 440,
      hasAchievements: false,
      unlockedCount: 0,
      totalCount: 0,
      percentComplete: 0
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No achievements');
  });

  it('says when Steam refused the game', () => {
    fixture.componentRef.setInput('progress', {
      appId: 440,
      hasAchievements: false,
      unavailable: true,
      unlockedCount: 0,
      totalCount: 0,
      percentComplete: 0
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Achievements unavailable');
  });
});
