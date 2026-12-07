import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/auth.service';
import { ThemePickerComponent } from '../theme-picker.component';

@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatIconModule, ThemePickerComponent],
  template: `
    <div class="layout">
      <aside>
        <div class="brand">
          <span class="logo"><mat-icon>admin_panel_settings</mat-icon></span>
          <div><b>GED Admin</b><small>Espace administrateur</small></div>
        </div>
        <nav>
          <a routerLink="/admin/overview" routerLinkActive="on"><mat-icon>insights</mat-icon>Vue d'ensemble</a>
          <a routerLink="/admin/users" routerLinkActive="on"><mat-icon>group</mat-icon>Utilisateurs</a>
          <a routerLink="/admin/activity" routerLinkActive="on"><mat-icon>history</mat-icon>Journal d'activité</a>
        </nav>
        <span class="grow"></span>
        <a class="back" routerLink="/dashboard"><mat-icon>arrow_back</mat-icon>Retour à l'application</a>
        <div class="foot">
          <span class="avatar">{{ initial() }}</span>
          <span class="who">{{ auth.user()?.name }}</span>
          <app-theme-picker />
          <button mat-icon-button (click)="auth.logout()" title="Déconnexion"><mat-icon>logout</mat-icon></button>
        </div>
      </aside>
      <main><router-outlet /></main>
    </div>
  `,
  styles: [`
    .layout { display: grid; grid-template-columns: 260px 1fr; min-height: 100vh; }
    aside { background: linear-gradient(180deg, var(--ged-navy), var(--ged-navy-2)); color: #fff; padding: 22px 16px;
            display: flex; flex-direction: column; gap: 6px; position: sticky; top: 0; height: 100vh; box-sizing: border-box; }
    .brand { display: flex; align-items: center; gap: 12px; padding: 4px 8px 22px; }
    .brand small { display: block; opacity: .65; font-size: 11.5px; margin-top: 2px; }
    .logo { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center;
            background: linear-gradient(135deg, var(--ged-primary), var(--ged-accent)); }
    nav { display: flex; flex-direction: column; gap: 4px; }
    nav a, .back { display: flex; align-items: center; gap: 12px; color: rgba(255,255,255,.75); text-decoration: none;
                   padding: 11px 14px; border-radius: 12px; font-size: 14px; font-weight: 500; transition: all .15s; }
    nav a:hover, .back:hover { background: rgba(255,255,255,.1); color: #fff; }
    nav a.on { background: linear-gradient(135deg, var(--ged-primary), color-mix(in srgb, var(--ged-primary) 55%, var(--ged-navy-2)));
               color: #fff; box-shadow: 0 6px 16px rgba(0,0,0,.25); }
    .grow { flex: 1; }
    .back { border: 1px solid rgba(255,255,255,.18); margin-bottom: 10px; }
    .foot { display: flex; align-items: center; gap: 8px; padding: 10px 8px 0; border-top: 1px solid rgba(255,255,255,.12); }
    .avatar { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-weight: 700;
              background: linear-gradient(135deg, var(--ged-accent), var(--ged-primary)); }
    .who { flex: 1; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .foot button { color: #fff; }
    main { min-width: 0; }
    @media (max-width: 860px) {
      .layout { grid-template-columns: 1fr; }
      aside { position: static; height: auto; }
    }
  `],
})
export class AdminShellComponent {
  auth = inject(AuthService);
  initial() { return (this.auth.user()?.name || '?').charAt(0).toUpperCase(); }
}
