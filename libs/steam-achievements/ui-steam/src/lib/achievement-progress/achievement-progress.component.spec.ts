import { TestBed } from '@angular/core/testing';
import { AchievementProgressComponent } from './achievement-progress.component';

describe('AchievementProgressComponent', () => {
  it.each([
    [12, 40, '12 of 40 achievements', '30%'],
    [0, 0, '0 of 0 achievements', '0%']
  ])('shows %s of %s', (unlocked, total, label, percent) => {
    const fixture = TestBed.createComponent(AchievementProgressComponent);
    fixture.componentRef.setInput('unlocked', unlocked);
    fixture.componentRef.setInput('total', total);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain(label);
    expect(text).toContain(percent);
  });
});
