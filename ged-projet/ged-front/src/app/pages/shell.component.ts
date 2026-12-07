import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../core/auth.service';
import { DocumentsService } from '../core/documents.service';
import { UserNotification } from '../core/models';
import { ThemePickerComponent } from './theme-picker.component';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatIconModule, MatSnackBarModule, ThemePickerComponent],
  template: `
    <header class="bar">
      <div class="inner">
        <div class="brand"><span class="logo"><mat-icon>inventory_2</mat-icon></span><span>GED</span></div>
        <nav>
          <a routerLink="/dashboard" routerLinkActive="on"><mat-icon>dashboard</mat-icon><span>Tableau de bord</span></a>
          <a routerLink="/documents" routerLinkActive="on"><mat-icon>description</mat-icon><span>Documents</span></a>
          <a routerLink="/upload" routerLinkActive="on"><mat-icon>cloud_upload</mat-icon><span>Déposer</span></a>
          <a routerLink="/assistant" routerLinkActive="on"><mat-icon>auto_awesome</mat-icon><span>Assistant IA</span></a>
          <a routerLink="/categories" routerLinkActive="on"><mat-icon>category</mat-icon><span>Catégories</span></a>
        </nav>
        <span class="spacer"></span>
        @if (auth.user()?.role === 'admin') {
          <a class="admin-btn" routerLink="/admin"><mat-icon>admin_panel_settings</mat-icon><span>Admin</span></a>
        }
        <div class="notification-wrap">
          <button mat-icon-button class="notification-button" title="Notifications" aria-label="Notifications"
            [attr.aria-expanded]="notificationOpen()" (click)="toggleNotifications()">
            <mat-icon>notifications</mat-icon>
            @if (unreadCount()) { <span class="notification-count">{{ unreadCount() > 99 ? '99+' : unreadCount() }}</span> }
          </button>
          @if (notificationOpen()) {
            <section class="notification-panel" aria-label="Centre de notifications">
              <div class="notification-head"><b>Notifications</b><button mat-button (click)="refreshNotifications()">Actualiser</button></div>
              @for (notification of notifications(); track notification.id) {
                <button class="notification-item" [class.unread]="!notification.read_at" (click)="markRead(notification)">
                  <mat-icon>{{ notification.type === 'document_shared' ? 'share' : 'event' }}</mat-icon>
                  <span><b>{{ notification.message }}</b><small>{{ notification.created_at.slice(0, 16) }}</small></span>
                  @if (!notification.read_at) { <span class="unread-dot"></span> }
                </button>
              } @empty {
                <p class="notification-empty">Aucune notification.</p>
              }
            </section>
          }
        </div>
        <app-theme-picker />
        <div class="user">
          <span class="avatar">{{ initial() }}</span>
          <span class="uname">{{ auth.user()?.name }}</span>
          <button mat-icon-button (click)="auth.logout()" title="Déconnexion"><mat-icon>logout</mat-icon></button>
        </div>
      </div>
    </header>
    <router-outlet />
  `,
  styles: [`
    .bar { background: linear-gradient(135deg, var(--ged-navy) 0%, var(--ged-navy-2) 62%, var(--ged-primary) 190%);
           color: #fff; box-shadow: 0 4px 20px rgba(0,0,0,.22); position: sticky; top: 0; z-index: 10; }
    .inner { max-width: 1140px; margin: 0 auto; padding: 0 24px; height: 64px; display: flex; align-items: center; gap: 18px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 1.25rem; letter-spacing: .04em; margin-right: 8px; }
    .logo { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center;
            background: linear-gradient(135deg, var(--ged-primary), var(--ged-accent)); }
    nav { display: flex; gap: 2px; }
    nav a { display: flex; align-items: center; gap: 6px; color: rgba(255,255,255,.75); text-decoration: none;
            padding: 8px 12px; border-radius: 10px; font-size: 13.5px; font-weight: 500; transition: all .15s; white-space: nowrap; }
    nav a mat-icon { font-size: 19px; width: 19px; height: 19px; }
    nav a:hover { background: rgba(255,255,255,.1); color: #fff; }
    nav a.on { background: rgba(255,255,255,.17); color: #fff; box-shadow: inset 0 -2px 0 var(--ged-accent); }
    .spacer { flex: 1; }
    .admin-btn { display: flex; align-items: center; gap: 6px; color: #fff; text-decoration: none; font-size: 13px; font-weight: 600;
                 padding: 7px 14px; border-radius: 999px; background: linear-gradient(135deg, var(--ged-accent), var(--ged-primary));
                 box-shadow: 0 4px 14px rgba(0,0,0,.25); }
    .admin-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .user { display: flex; align-items: center; gap: 8px; font-size: 14px; }
    .avatar { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-weight: 700;
              background: linear-gradient(135deg, var(--ged-accent), var(--ged-primary)); border: 2px solid rgba(255,255,255,.35); }
    .user button { color: #fff; }
    .notification-wrap { position: relative; }
    .notification-button { color: #fff; position: relative; }
    .notification-count { position: absolute; top: 0; right: 0; min-width: 17px; height: 17px; padding: 0 4px; display: grid; place-items: center;
                         border-radius: 999px; background: #ef4444; color: #fff; font-size: 10px; font-weight: 700; }
    .notification-panel { position: absolute; top: 48px; right: -44px; width: min(360px, calc(100vw - 32px)); max-height: 420px; overflow: auto;
                          border: 1px solid var(--ged-border); border-radius: 14px; background: var(--ged-surface); color: var(--ged-text);
                          box-shadow: 0 16px 40px rgba(0,0,0,.2); }
    .notification-head { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-bottom: 1px solid var(--ged-border); }
    .notification-head button { color: var(--ged-primary); }
    .notification-item { width: 100%; display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; text-align: left; border: 0;
                         border-bottom: 1px solid var(--ged-border); color: inherit; background: transparent; cursor: pointer; }
    .notification-item:hover, .notification-item.unread { background: var(--ged-soft); }
    .notification-item > mat-icon { flex: 0 0 auto; color: var(--ged-primary); }
    .notification-item > span:nth-child(2) { display: grid; gap: 4px; min-width: 0; }
    .notification-item b { font-size: 13px; font-weight: 500; }
    .notification-item small, .notification-empty { color: var(--ged-muted); }
    .notification-item small { font-size: 11px; }
    .unread-dot { flex: 0 0 8px; width: 8px; height: 8px; margin: 5px 0 0 auto; border-radius: 50%; background: var(--ged-primary); }
    .notification-empty { margin: 0; padding: 18px 14px; text-align: center; }
    @media (max-width: 1050px) { nav a span { display: none; } nav a { padding: 8px 10px; } .uname { display: none; } }
  `],
})
export class ShellComponent implements OnInit {
  auth = inject(AuthService);
  private documents = inject(DocumentsService);
  private snack = inject(MatSnackBar);
  notifications = signal<UserNotification[]>([]);
  notificationOpen = signal(false);
  unreadCount() { return this.notifications().filter(item => !item.read_at).length; }

  ngOnInit() {
    this.refreshNotifications();
  }

  toggleNotifications() {
    this.notificationOpen.update(open => !open);
    if (this.notificationOpen()) this.refreshNotifications();
  }

  refreshNotifications() {
    this.documents.notifications().subscribe({
      next: items => this.notifications.set(items),
      error: error => this.snack.open(error.message || 'Impossible de charger les notifications.', 'OK', { duration: 4000 }),
    });
  }

  markRead(notification: UserNotification) {
    if (notification.read_at) return;
    this.documents.markNotificationRead(notification.id).subscribe({
      next: updated => this.notifications.update(items => items.map(item => item.id === updated.id ? updated : item)),
      error: error => this.snack.open(error.message || 'Impossible de marquer la notification comme lue.', 'OK', { duration: 4000 }),
    });
  }

  initial() { return (this.auth.user()?.name || '?').charAt(0).toUpperCase(); }
}
