import { Component, OnInit, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AdminService } from '../../core/admin.service';
import { formatSize } from '../../core/format';
import { AdminOverview } from '../../core/models';
import { BarsComponent } from '../bars.component';

@Component({
  selector: 'app-admin-overview',
  imports: [MatIconModule, BarsComponent],
  template: `
    <div class="page">
      <h1>Vue d'ensemble</h1>
      <p class="intro">Indicateurs globaux de la plateforme.</p>
      @if (o(); as s) {
        <div class="kpis">
          <div class="kpi"><span class="ic i1"><mat-icon>group</mat-icon></span><div><div class="n">{{ s.users_count }}</div><div class="l">Utilisateurs</div></div></div>
          <div class="kpi"><span class="ic i2"><mat-icon>shield</mat-icon></span><div><div class="n">{{ s.admins_count }}</div><div class="l">Administrateurs</div></div></div>
          <div class="kpi"><span class="ic i3"><mat-icon>description</mat-icon></span><div><div class="n">{{ s.documents_count }}</div><div class="l">Documents</div></div></div>
          <div class="kpi"><span class="ic i4"><mat-icon>storage</mat-icon></span><div><div class="n">{{ fmt(s.storage_bytes) }}</div><div class="l">Stockage</div></div></div>
          <div class="kpi"><span class="ic i5"><mat-icon>auto_awesome</mat-icon></span><div><div class="n">{{ s.ai_analyzed }}</div><div class="l">Analysés par l'IA ({{ s.ai_claude }} par Claude)</div></div></div>
        </div>

        <div class="grid">
          <div class="panel"><h2>Documents par catégorie</h2><app-bars [items]="s.by_category" mode="h" /></div>
          <div class="panel"><h2>Documents par utilisateur</h2><app-bars [items]="s.by_user" mode="h" /></div>
          <div class="panel wide"><h2>Dépôts sur 6 mois</h2><app-bars [items]="s.by_month" mode="v" /></div>
        </div>
      }
    </div>
  `,
  styles: [`
    .intro { margin: -12px 0 24px; color: var(--ged-muted); }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; margin-bottom: 20px; }
    .kpi { display: flex; align-items: center; gap: 14px; background: var(--ged-surface); border: 1px solid var(--ged-border);
           border-radius: 16px; padding: 18px; box-shadow: var(--ged-shadow); }
    .ic { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; color: #fff; flex: none; }
    .i1 { background: linear-gradient(135deg, var(--ged-primary), var(--ged-primary-dark)); }
    .i2 { background: linear-gradient(135deg, #8b5cf6, #6d28d9); }
    .i3 { background: linear-gradient(135deg, #10b981, #059669); }
    .i4 { background: linear-gradient(135deg, #f59e0b, #d97706); }
    .i5 { background: linear-gradient(135deg, var(--ged-accent), var(--ged-navy-2)); }
    .n { font-size: 1.6rem; font-weight: 700; letter-spacing: -.02em; }
    .l { font-size: 12.5px; color: var(--ged-muted); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 18px; }
    .wide { grid-column: 1 / -1; }
  `],
})
export class AdminOverviewComponent implements OnInit {
  private svc = inject(AdminService);
  o = signal<AdminOverview | null>(null);
  fmt = formatSize;
  ngOnInit() { this.svc.overview().subscribe(r => this.o.set(r)); }
}
