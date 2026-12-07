import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AdminService } from '../../core/admin.service';
import { ActivityItem } from '../../core/models';

const META: Record<string, { icon: string; label: string; color: string }> = {
  login: { icon: 'login', label: 'Connexion', color: '#3b82f6' },
  upload: { icon: 'cloud_upload', label: 'Dépôt', color: '#10b981' },
  download: { icon: 'download', label: 'Téléchargement', color: '#06b6d4' },
  archive: { icon: 'archive', label: 'Archivage', color: '#f59e0b' },
  restore: { icon: 'unarchive', label: 'Restauration', color: '#8b5cf6' },
  delete: { icon: 'delete', label: 'Suppression', color: '#ef4444' },
  user_create: { icon: 'person_add', label: 'Utilisateur créé', color: '#10b981' },
  user_update: { icon: 'manage_accounts', label: 'Utilisateur modifié', color: '#f59e0b' },
  user_delete: { icon: 'person_remove', label: 'Utilisateur supprimé', color: '#ef4444' },
};

@Component({
  selector: 'app-admin-activity',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="page">
      <div class="head">
        <h1>Journal d'activité</h1>
        <button mat-stroked-button (click)="load()"><mat-icon>refresh</mat-icon> Actualiser</button>
      </div>
      <div class="panel">
        @for (a of items(); track a.id) {
          <div class="row">
            <span class="ico" [style.background]="meta(a.action).color"><mat-icon>{{ meta(a.action).icon }}</mat-icon></span>
            <div class="mid">
              <b>{{ meta(a.action).label }}</b>
              @if (a.label) { <span class="lab"> — {{ a.label }}</span> }
              <div class="sub">par {{ a.user?.name ?? 'système' }}</div>
            </div>
            <span class="when">{{ a.created_at.slice(0, 16) }}</span>
          </div>
        } @empty {
          <p class="sub">Aucune activité pour le moment.</p>
        }
      </div>
    </div>
  `,
  styles: [`
    .row { display: flex; align-items: center; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--ged-border); }
    .row:last-child { border-bottom: 0; }
    .ico { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; color: #fff; flex: none; }
    .ico mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .mid { flex: 1; min-width: 0; }
    .lab { color: var(--ged-muted); }
    .when { font-size: 12.5px; color: var(--ged-muted); white-space: nowrap; }
  `],
})
export class AdminActivityComponent implements OnInit {
  private svc = inject(AdminService);
  items = signal<ActivityItem[]>([]);

  ngOnInit() { this.load(); }
  load() { this.svc.activity(80).subscribe(a => this.items.set(a)); }
  meta(a: string) { return META[a] ?? { icon: 'bolt', label: a, color: '#64748b' }; }
}
