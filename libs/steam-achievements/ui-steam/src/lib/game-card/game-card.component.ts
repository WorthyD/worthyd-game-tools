import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { GameProgress, OwnedGame } from '@steam-achievements/models';
import { AchievementProgressComponent } from '../achievement-progress/achievement-progress.component';
import { PlaytimePipe } from '../playtime/playtime.pipe';

/**
 * A game in the library: header art, name, playtime and, once known, achievement progress.
 * Wrap it in a link to make it navigable.
 */
@Component({
  selector: 'lib-game-card',
  imports: [AchievementProgressComponent, MatCardModule, PlaytimePipe],
  template: `
    <mat-card appearance="outlined" class="game-card">
      <img mat-card-image [src]="game().headerImageUrl" [alt]="''" loading="lazy" />
      <mat-card-header>
        <mat-card-title>{{ game().name }}</mat-card-title>
        <mat-card-subtitle>
          {{ game().playtimeMinutes | playtime }} played
          @if (game().playtimeTwoWeeksMinutes > 0) {
            · {{ game().playtimeTwoWeeksMinutes | playtime }} in the last 2 weeks
          }
        </mat-card-subtitle>
      </mat-card-header>
      <mat-card-content>
        @if (progress(); as p) {
          @if (p.hasAchievements) {
            <lib-achievement-progress [unlocked]="p.unlockedCount" [total]="p.totalCount" />
          } @else if (p.unavailable) {
            <span class="muted">Achievements unavailable</span>
          } @else {
            <span class="muted">No achievements</span>
          }
        } @else {
          <span class="muted">Checking achievements…</span>
        }
      </mat-card-content>
    </mat-card>
  `,
  styles: `
    .game-card {
      height: 100%;
    }
    img {
      aspect-ratio: 460 / 215;
      object-fit: cover;
    }
    mat-card-content {
      margin-top: auto;
      padding-top: 8px;
      font-size: 0.875rem;
    }
    .muted {
      opacity: 0.7;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GameCardComponent {
  readonly game = input.required<OwnedGame>();
  /** Achievement progress; undefined while it hasn't been checked yet. */
  readonly progress = input<GameProgress>();
}
