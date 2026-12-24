import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { GameAchievement } from '@steam-achievements/models';

/** One achievement: icon (grey while locked), name, description, unlock date and rarity. */
@Component({
  selector: 'lib-achievement-item',
  imports: [DatePipe, DecimalPipe],
  template: `
    @let a = achievement();
    <img [src]="a.achieved ? a.iconUrl : a.iconGrayUrl" alt="" width="64" height="64" loading="lazy" />
    <div class="text">
      <div class="name">{{ a.displayName }}</div>
      <div class="description">{{ description() }}</div>
      <div class="meta">
        @if (unlockedAtMs(); as ms) {
          <span>Unlocked {{ ms | date: 'mediumDate' }}</span>
        } @else {
          <span>Locked</span>
        }
        @if (a.globalPercent !== undefined) {
          <span>&nbsp;· {{ a.globalPercent | number: '1.0-1' }}% of players</span>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 8px 0;
    }
    img {
      border-radius: 4px;
      flex: none;
    }
    .name {
      font-weight: 500;
    }
    .description,
    .meta {
      opacity: 0.75;
      font-size: 0.875rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AchievementItemComponent {
  readonly achievement = input.required<GameAchievement>();

  protected readonly description = computed(() => {
    const a = this.achievement();
    if (a.hidden && !a.achieved) {
      return 'Hidden achievement';
    }
    return a.description ?? '';
  });
  protected readonly unlockedAtMs = computed(() => {
    const at = this.achievement().unlockedAt;
    return at ? at * 1000 : null;
  });
}
