import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { GameProgressStore, SteamProfileStore } from '@steam-achievements/data-access';

/** App frame shared by web, mobile and desktop: toolbar with the tracked profile, then the page. */
@Component({
  selector: 'lib-steam-shell',
  imports: [MatButtonModule, MatToolbarModule, RouterLink, RouterOutlet],
  template: `
    <mat-toolbar>
      <a routerLink="/" class="title">Steam Achievement Tracker</a>
      <span class="spacer"></span>
      @if (store.player(); as player) {
        <img class="avatar" [src]="player.avatarUrl" alt="" width="32" height="32" />
        <span class="name">{{ player.personaName }}</span>
        <button mat-button type="button" (click)="signOut()">Switch profile</button>
      }
    </mat-toolbar>
    <main>
      <router-outlet />
    </main>
  `,
  styles: `
    .title {
      color: inherit;
      text-decoration: none;
    }
    .spacer {
      flex: 1;
    }
    .avatar {
      border-radius: 50%;
      margin-right: 8px;
    }
    .name {
      margin-right: 8px;
      font-size: 1rem;
    }
    main {
      max-width: 1200px;
      margin: 0 auto;
      padding: 16px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SteamShellComponent implements OnInit {
  protected readonly store = inject(SteamProfileStore);
  private readonly progress = inject(GameProgressStore);
  private readonly router = inject(Router);

  ngOnInit(): void {
    if (this.store.hasProfile() && !this.store.player()) {
      void this.store.restore();
    }
  }

  protected signOut(): void {
    this.store.signOut();
    this.progress.reset();
    void this.router.navigate(['/']);
  }
}
