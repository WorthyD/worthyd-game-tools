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

  it('shows the global unlock stats', () => {
    fixture.componentRef.setInput('progress', {
      appId: 440,
      hasAchievements: true,
      unlockedCount: 3,
      totalCount: 4,
      percentComplete: 75,
      globalAveragePercent: 23.46,
      globalMedianPercent: 15,
      globalRarestPercent: 0.384,
      rarestUnlockedPercent: 9
    });
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).querySelector('.global')?.textContent ?? '';
    expect(text).toContain('23.5%');
    expect(text).toContain('15%');
    expect(text).toContain('0.38%');
    expect(text).not.toContain('9%');
  });

  it('leaves out the global stats until they are known', () => {
    fixture.componentRef.setInput('progress', {
      appId: 440,
      hasAchievements: true,
      unlockedCount: 3,
      totalCount: 4,
      percentComplete: 75
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.global')).toBeNull();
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

  describe('menu', () => {
    const openMenu = () => {
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.menu-button')?.click();
      fixture.detectChanges();
      return Array.from(document.querySelectorAll<HTMLElement>('.mat-mdc-menu-item'));
    };

    it('pins the game, refreshes its stats and links to its store page', () => {
      const pin = jest.fn();
      const refresh = jest.fn();
      fixture.componentInstance.pinToggle.subscribe(pin);
      fixture.componentInstance.refresh.subscribe(refresh);

      const [pinItem, refreshItem, , storeItem] = openMenu();
      expect(pinItem.textContent).toContain('Pin game');
      expect(storeItem.getAttribute('href')).toBe('https://store.steampowered.com/app/440/');
      expect(storeItem.getAttribute('target')).toBe('_blank');
      pinItem.click();
      expect(pin).toHaveBeenCalled();

      openMenu()[1].click();
      expect(refresh).toHaveBeenCalled();
      expect(refreshItem).toBeTruthy();
    });

    it('offers to unpin a pinned game and marks it pinned', () => {
      fixture.componentRef.setInput('pinned', true);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector('.pin')).not.toBeNull();
      expect(openMenu()[0].textContent).toContain('Unpin game');
    });

    it('shows a refresh in progress', () => {
      fixture.componentRef.setInput('refreshing', true);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain('Refreshing achievements');
      expect(openMenu()[1].hasAttribute('disabled') || openMenu()[1].getAttribute('aria-disabled') === 'true').toBe(
        true
      );
    });

    it('opens on right-click instead of the browser menu', async () => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 });
      (fixture.nativeElement as HTMLElement).querySelector('img')?.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
      expect(document.querySelectorAll('.mat-mdc-menu-item').length).toBeGreaterThan(0);
    });
  });

  describe('metadata', () => {
    it('shows the time to beat', () => {
      fixture.componentRef.setInput('metadata', {
        appId: 440,
        sources: ['igdb'],
        timeToBeat: { normallySeconds: 45_000, completelySeconds: 144_000, submissions: 30 }
      });
      fixture.detectChanges();
      const text = (fixture.nativeElement as HTMLElement).querySelector('.time-to-beat')?.textContent ?? '';
      expect(text.replace(/\s+/g, ' ')).toContain('Time to beat: 12.5 hrs main · 40 hrs 100%');
    });

    it('shows nothing without a time to beat', () => {
      fixture.componentRef.setInput('metadata', { appId: 440, sources: ['igdb'] });
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector('.time-to-beat')).toBeNull();
    });

    it('offers to refresh metadata', () => {
      const refreshMetadata = jest.fn();
      fixture.componentInstance.refreshMetadata.subscribe(refreshMetadata);
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.menu-button')?.click();
      fixture.detectChanges();
      const item = Array.from(document.querySelectorAll<HTMLElement>('.mat-mdc-menu-item')).find((el) =>
        el.textContent?.includes('Refresh metadata')
      );
      item?.click();
      expect(refreshMetadata).toHaveBeenCalled();
    });
  });
});
