import { Routes } from '@angular/router';
import { requireProfileGuard, skipProfileSelectGuard } from './profile.guard';
import { SteamShellComponent } from './shell/steam-shell.component';

/**
 * Every page of the tracker. Web, mobile and desktop all use these routes; apps only differ in
 * providers (API URL, location strategy). Apps must enable withComponentInputBinding().
 */
export const steamAchievementsRoutes: Routes = [
  {
    path: '',
    component: SteamShellComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Steam Achievement Tracker',
        canActivate: [skipProfileSelectGuard],
        loadComponent: () =>
          import('./profile-select/profile-select-page.component').then((m) => m.ProfileSelectPageComponent)
      },
      {
        path: 'library',
        title: 'Library · Steam Achievement Tracker',
        canActivate: [requireProfileGuard],
        loadComponent: () => import('./library/library-page.component').then((m) => m.LibraryPageComponent)
      },
      {
        path: 'games/:appId',
        title: 'Achievements · Steam Achievement Tracker',
        canActivate: [requireProfileGuard],
        loadComponent: () => import('./game-detail/game-detail-page.component').then((m) => m.GameDetailPageComponent)
      },
      { path: '**', redirectTo: '' }
    ]
  }
];
