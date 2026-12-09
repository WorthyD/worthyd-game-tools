import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { GameProgress, OwnedGame } from '@steam-achievements/models';
import { AchievementProgressComponent } from '../achievement-progress/achievement-progress.component';
import { PlaytimePipe } from '../playtime/playtime.pipe';

/**
 * A game in the library: header art, name, playtime and, once known, achievement progress with the
 * game's global unlock stats (average and median unlock rate, and the player's rarest unlock).
 * Wrap it in a link to make it navigable.
 */
@Component({
  selector: 'lib-game-card',
  imports: [AchievementProgressComponent, DecimalPipe, MatCardModule, PlaytimePipe],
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
            @if (p.globalAveragePercent !== undefined || p.rarestUnlockedPercent !== undefined) {
              <dl class="global">
                @if (p.globalAveragePercent !== undefined) {
                  <div title="Average share of players who unlocked each achievement">
                    <dt>Global avg</dt>
                    <dd>{{ p.globalAveragePercent | number: '1.0-1' }}%</dd>
                  </div>
                }
                @if (p.globalMedianPercent !== undefined) {
                  <div title="Median share of players who unlocked each achievement">
                    <dt>Median</dt>
                    <dd>{{ p.globalMedianPercent | number: '1.0-1' }}%</dd>
                  </div>
                }
                <div title="Share of players who unlocked the rarest achievement you have">
                  <dt>Your rarest</dt>
                  <dd>
                    @if (p.rarestUnlockedPercent !== undefined) {
                      {{ p.rarestUnlockedPercent | number: '1.0-2' }}%
                    } @else {
                      —
                    }
                  </dd>
                </div>
              </dl>
            }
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
    .global {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      margin: 8px 0 0;
    }
    .global dt {
      font-size: 0.75rem;
      color: var(--mat-sys-on-surface-variant);
    }
    .global dd {
      margin: 0;
      font-weight: 500;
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
