import { TestBed } from '@angular/core/testing';
import { LibraryStats } from '@steam-achievements/models';
import { LibraryStatsComponent } from './library-stats.component';

function render(stats: LibraryStats): HTMLElement {
  const fixture = TestBed.createComponent(LibraryStatsComponent);
  fixture.componentRef.setInput('stats', stats);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('LibraryStatsComponent', () => {
  it('shows the average, median and rarest unlock', () => {
    const text = render({
      startedGames: 12,
      averagePercent: 46.25,
      medianPercent: 40,
      rarest: { appId: 1, gameName: 'Celeste', percent: 0.456 }
    }).textContent;

    expect(text).toContain('46.3%');
    expect(text).toContain('40%');
    expect(text).toContain('0.46%');
    expect(text).toContain('Celeste');
    expect(text).toContain('Across 12 games');
  });

  it('shows a dash when no rarest unlock is known yet', () => {
    const el = render({ startedGames: 1, averagePercent: 50, medianPercent: 50 });
    expect(el.querySelectorAll('.tile')[2].textContent).toContain('—');
    expect(el.textContent).toContain('Across 1 game with');
  });
});
