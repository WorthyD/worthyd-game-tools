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
});
