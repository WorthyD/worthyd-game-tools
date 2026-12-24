import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LibraryStats } from '@steam-achievements/models';

/** Average and median completion and the rarest unlock, as a row of stat tiles. */
@Component({
  selector: 'lib-library-stats',
  imports: [DecimalPipe],
  template: `
    @let s = stats();
    <dl>
      <div class="tile">
        <dt>Average completion</dt>
        <dd>{{ s.averagePercent | number: '1.0-1' }}%</dd>
      </div>
      <div class="tile">
        <dt>Median completion</dt>
        <dd>{{ s.medianPercent | number: '1.0-1' }}%</dd>
      </div>
      <div class="tile">
        <dt>Rarest achievement</dt>
        @if (s.rarest; as rarest) {
          <dd>{{ rarest.percent | number: '1.0-2' }}%</dd>
          <dd class="detail">{{ rarest.gameName }}</dd>
        } @else {
          <dd>—</dd>
        }
      </div>
    </dl>
    <p class="note">
      Across {{ s.startedGames }} {{ s.startedGames === 1 ? 'game' : 'games' }} with an achievement unlocked
    </p>
  `,
  styles: `
    :host {
      display: block;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 12px;
      margin: 0;
    }
    .tile {
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container);
    }
    dt {
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
    }
    dd {
      margin: 4px 0 0;
      font-size: 1.5rem;
      font-weight: 500;
    }
    dd.detail {
      margin-top: 0;
      font-size: 0.8125rem;
      font-weight: 400;
      color: var(--mat-sys-on-surface-variant);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .note {
      margin: 6px 0 0;
      font-size: 0.75rem;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LibraryStatsComponent {
  readonly stats = input.required<LibraryStats>();
}
