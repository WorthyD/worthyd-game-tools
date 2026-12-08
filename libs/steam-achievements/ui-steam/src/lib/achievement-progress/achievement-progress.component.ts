import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';

/** "12 of 40 achievements (30%)" with a progress bar. */
@Component({
  selector: 'lib-achievement-progress',
  imports: [MatProgressBarModule],
  template: `
    <div class="label">
      <span>{{ unlocked() }} of {{ total() }} achievements</span>
      <span>{{ percent() }}%</span>
    </div>
    <mat-progress-bar mode="determinate" [value]="percent()" [attr.aria-label]="ariaLabel()" />
  `,
  styles: `
    :host {
      display: block;
    }
    .label {
      display: flex;
      justify-content: space-between;
      margin-bottom: 4px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AchievementProgressComponent {
  readonly unlocked = input.required<number>();
  readonly total = input.required<number>();

  protected readonly percent = computed(() =>
    this.total() === 0 ? 0 : Math.round((this.unlocked() / this.total()) * 100)
  );
  protected readonly ariaLabel = computed(() => `${this.percent()}% of achievements unlocked`);
}
