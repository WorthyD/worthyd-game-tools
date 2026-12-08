import { TestBed } from '@angular/core/testing';
import { GameAchievement } from '@steam-achievements/models';
import { AchievementItemComponent } from './achievement-item.component';

const base: GameAchievement = {
  apiName: 'A',
  displayName: 'Secret ending',
  description: 'Find the cake',
  iconUrl: 'on.jpg',
  iconGrayUrl: 'off.jpg',
  hidden: true,
  achieved: false,
  globalPercent: 12.34
};

function render(achievement: GameAchievement): HTMLElement {
  const fixture = TestBed.createComponent(AchievementItemComponent);
  fixture.componentRef.setInput('achievement', achievement);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('AchievementItemComponent', () => {
  it('hides the description of a locked hidden achievement', () => {
    const el = render(base);
    expect(el.textContent).toContain('Hidden achievement');
    expect(el.textContent).not.toContain('Find the cake');
    expect(el.textContent).toContain('Locked');
    expect(el.textContent).toContain('12.3% of players');
    expect(el.querySelector('img')?.getAttribute('src')).toBe('off.jpg');
  });

  it('shows an unlocked achievement in colour with its description', () => {
    const el = render({ ...base, achieved: true, unlockedAt: 1700000000 });
    expect(el.textContent).toContain('Find the cake');
    expect(el.textContent).toContain('Unlocked');
    expect(el.querySelector('img')?.getAttribute('src')).toBe('on.jpg');
  });
});
