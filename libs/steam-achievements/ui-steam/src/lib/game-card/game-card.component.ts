import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { GameMetadata, GameProgress, OwnedGame } from '@steam-achievements/models';
import { AchievementProgressComponent } from '../achievement-progress/achievement-progress.component';
import { PlaytimePipe } from '../playtime/playtime.pipe';

/** The game's page on the Steam store. */
export function steamStoreUrl(appId: number): string {
  return `https://store.steampowered.com/app/${appId}/`;
}

/**
 * A game in the library: header art, name, playtime and, once known, achievement progress with the
 * game's global unlock stats (average, median and rarest unlock rate). With `link` the card opens
 * that route. Its menu (the ⋮ button, or a right-click anywhere on the card) pins the game, refreshes
 * its stats or metadata and opens its store page. With metadata it also shows the time to beat.
 */
@Component({
  selector: 'lib-game-card',
  imports: [
    AchievementProgressComponent,
    DecimalPipe,
    MatButtonModule,
    MatCardModule,
    MatMenuModule,
    NgTemplateOutlet,
    PlaytimePipe,
    RouterLink
  ],
  host: { '(contextmenu)': 'openContextMenu($event)' },
  template: `
    <mat-card appearance="outlined" class="game-card" [class.pinned]="pinned()">
      @if (link(); as link) {
        <a [routerLink]="link" class="body">
          <ng-container [ngTemplateOutlet]="body" />
        </a>
      } @else {
        <div class="body">
          <ng-container [ngTemplateOutlet]="body" />
        </div>
      }

      <button
        mat-icon-button
        class="menu-button"
        [matMenuTriggerFor]="menu"
        [attr.aria-label]="'More options for ' + game().name"
      >
        <span aria-hidden="true">⋮</span>
      </button>
      <!-- Where a right-click opens the menu: moved to the pointer before opening. -->
      <span
        class="context-anchor"
        [style.left.px]="contextPosition().x"
        [style.top.px]="contextPosition().y"
        [matMenuTriggerFor]="menu"
        #contextTrigger="matMenuTrigger"
      ></span>
    </mat-card>

    <mat-menu #menu="matMenu">
      <button mat-menu-item (click)="pinToggle.emit()">{{ pinned() ? 'Unpin game' : 'Pin game' }}</button>
      <button mat-menu-item [disabled]="refreshing()" (click)="refresh.emit()">
        {{ refreshing() ? 'Refreshing stats…' : 'Refresh stats' }}
      </button>
      <button mat-menu-item [disabled]="refreshingMetadata()" (click)="refreshMetadata.emit()">
        {{ refreshingMetadata() ? 'Refreshing metadata…' : 'Refresh metadata' }}
      </button>
      <a mat-menu-item [href]="storeUrl()" target="_blank" rel="noopener noreferrer">Open store page</a>
    </mat-menu>

    <ng-template #body>
      <img mat-card-image [src]="game().headerImageUrl" [alt]="''" loading="lazy" />
      <mat-card-header>
        <mat-card-title>
          @if (pinned()) {
            <span class="pin" title="Pinned">📌</span>
          }
          {{ game().name }}
        </mat-card-title>
        <mat-card-subtitle>
          {{ game().playtimeMinutes | playtime }} played
          @if (game().playtimeTwoWeeksMinutes > 0) {
            · {{ game().playtimeTwoWeeksMinutes | playtime }} in the last 2 weeks
          }
        </mat-card-subtitle>
      </mat-card-header>
      @if (metadata()?.timeToBeat; as ttb) {
        <p class="time-to-beat" [title]="timeToBeatTitle()">
          Time to beat:
          @if (ttb.normallySeconds) {
            {{ ttb.normallySeconds / 60 | playtime }} main
          }
          @if (ttb.normallySeconds && ttb.completelySeconds) {
            ·
          }
          @if (ttb.completelySeconds) {
            {{ ttb.completelySeconds / 60 | playtime }} 100%
          }
          @if (!ttb.normallySeconds && !ttb.completelySeconds && ttb.hastilySeconds) {
            {{ ttb.hastilySeconds / 60 | playtime }} rushed
          }
        </p>
      } @else if (refreshingMetadata()) {
        <p class="time-to-beat muted">Refreshing metadata…</p>
      }
      <mat-card-content>
        @if (refreshing()) {
          <span class="muted">Refreshing achievements…</span>
        } @else if (progress(); as p) {
          @if (p.hasAchievements) {
            <lib-achievement-progress [unlocked]="p.unlockedCount" [total]="p.totalCount" />
            @if (p.globalAveragePercent !== undefined) {
              <dl class="global">
                <div title="Average share of players who unlocked each achievement">
                  <dt>Global avg</dt>
                  <dd>{{ p.globalAveragePercent | number: '1.0-1' }}%</dd>
                </div>
                @if (p.globalMedianPercent !== undefined) {
                  <div title="Median share of players who unlocked each achievement">
                    <dt>Median</dt>
                    <dd>{{ p.globalMedianPercent | number: '1.0-1' }}%</dd>
                  </div>
                }
                @if (p.globalRarestPercent !== undefined) {
                  <div title="Share of players who unlocked the game's rarest achievement">
                    <dt>Rarest</dt>
                    <dd>{{ p.globalRarestPercent | number: '1.0-2' }}%</dd>
                  </div>
                }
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
    </ng-template>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .game-card {
      position: relative;
      height: 100%;
    }
    .game-card.pinned {
      border-color: var(--mat-sys-primary);
    }
    .body {
      display: flex;
      flex-direction: column;
      flex: 1;
      color: inherit;
      text-decoration: none;
    }
    img {
      aspect-ratio: 460 / 215;
      object-fit: cover;
    }
    .menu-button {
      position: absolute;
      top: 4px;
      right: 4px;
      font-size: 1.25rem;
      line-height: 1;
      color: #fff;
      background: rgb(0 0 0 / 45%);
    }
    .context-anchor {
      position: absolute;
      width: 0;
      height: 0;
      pointer-events: none;
    }
    .time-to-beat {
      margin: 4px 16px 0;
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
    }
    .pin {
      font-size: 0.875em;
      margin-right: 2px;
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
  /** Route the card opens, e.g. ['/games', appId]. Without it the card isn't a link. */
  readonly link = input<string | unknown[]>();
  readonly pinned = input(false);
  /** True while the game's stats are being refreshed by hand. */
  readonly refreshing = input(false);
  /** Extra facts from other sources (time to beat, …); undefined until fetched. */
  readonly metadata = input<GameMetadata>();
  readonly refreshingMetadata = input(false);

  readonly pinToggle = output<void>();
  readonly refresh = output<void>();
  readonly refreshMetadata = output<void>();

  protected readonly storeUrl = computed(() => steamStoreUrl(this.game().appId));
  protected readonly timeToBeatTitle = computed(() => {
    const submissions = this.metadata()?.timeToBeat?.submissions;
    return `From IGDB player submissions${submissions ? ` (${submissions})` : ''}`;
  });
  protected readonly contextPosition = signal({ x: 0, y: 0 });
  private readonly contextTrigger = viewChild.required<MatMenuTrigger>('contextTrigger');

  /** Right-click opens the card's menu at the pointer instead of the browser's menu. */
  protected openContextMenu(event: MouseEvent): void {
    event.preventDefault();
    const card = (event.currentTarget as HTMLElement).querySelector('.game-card');
    const box = card?.getBoundingClientRect();
    this.contextPosition.set({ x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) });
    // Let the anchor move before the menu measures where to open.
    setTimeout(() => this.contextTrigger().openMenu());
  }
}
