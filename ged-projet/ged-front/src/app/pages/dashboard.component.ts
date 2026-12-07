import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { DocumentsService } from '../core/documents.service';
import { formatSize } from '../core/format';
import { Stats } from '../core/models';
import { BarsComponent } from './bars.component';

@Component({
  selector: 'app-dashboard',
  imports: [MatIconModule, RouterLink, BarsComponent],
  template: `
    <div class="page">
      <h1>Tableau de bord</h1>
      <p class="intro">Vue d'ensemble de vos archives documentaires.</p>
      @if (stats(); as s) {
        <div class="cards">
          <div class="stat c1"><span class="ic"><mat-icon>folder_open</mat-icon></span><div class="n">{{ s.total }}</div><div class="l">Documents</div></div>
          <div class="stat c2"><span class="ic"><mat-icon>check_circle</mat-icon></span><div class="n">{{ s.active }}</div><div class="l">Actifs</div></div>
          <div class="stat c3"><span class="ic"><mat-icon>archive</mat-icon></span><div class="n">{{ s.archived }}</div><div class="l">Archivés</div></div>
          <div class="stat c4"><span class="ic"><mat-icon>star</mat-icon></span><div class="n">{{ s.starred }}</div><div class="l">Favoris</div></div>
          <div class="stat c5"><span class="ic"><mat-icon>storage</mat-icon></span><div class="n">{{ fmt(s.total_size) }}</div><div class="l">Espace utilisé</div></div>
        </div>

        <div class="grid2">
          <div class="panel">
            <h2>Documents par catégorie</h2>
            <app-bars [items]="s.by_category" mode="h" />
          </div>
          <div class="panel">
            <h2>Dépôts des 6 derniers mois</h2>
            <app-bars [items]="s.by_month" mode="v" />
          </div>
        </div>

        <a class="ai-banner" routerLink="/assistant">
          <span class="ic2"><mat-icon>auto_awesome</mat-icon></span>
          <span class="txt">
            <b>Assistant IA</b>
            <small>{{ s.ai_analyzed }} document(s) analysé(s) par l'IA — posez une question sur vos archives</small>
          </span>
          <mat-icon>arrow_forward</mat-icon>
        </a>
      }
    </div>
  `,
  styles: [`
    .intro { margin: -12px 0 24px; color: var(--ged-muted); }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 18px; margin-bottom: 22px; }
    .stat { position: relative; overflow: hidden; color: #fff; border-radius: 18px; padding: 22px;
            box-shadow: 0 10px 25px rgba(15,23,42,.15); transition: transform .2s; }
    .stat:hover { transform: translateY(-4px); }
    .stat::after { content: ''; position: absolute; right: -30px; top: -30px; width: 110px; height: 110px;
                   border-radius: 50%; background: rgba(255,255,255,.12); }
    .c1 { background: linear-gradient(135deg, var(--ged-primary), var(--ged-primary-dark)); }
    .c2 { background: linear-gradient(135deg, #10b981, #059669); }
    .c3 { background: linear-gradient(135deg, #f59e0b, #d97706); }
    .c4 { background: linear-gradient(135deg, #ec4899, #be185d); }
    .c5 { background: linear-gradient(135deg, var(--ged-accent), var(--ged-navy-2)); }
    .ic { display: inline-grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: rgba(255,255,255,.2); }
    .n { font-size: 2.1rem; font-weight: 700; margin-top: 14px; letter-spacing: -.02em; }
    .l { opacity: .9; font-size: 14px; font-weight: 500; }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 18px; margin-bottom: 22px; }
    .ai-banner { display: flex; align-items: center; gap: 16px; padding: 18px 22px; border-radius: 16px; text-decoration: none; color: #fff;
                 background: linear-gradient(120deg, var(--ged-navy), var(--ged-primary)); box-shadow: 0 10px 28px rgba(0,0,0,.2);
                 transition: transform .2s; }
    .ai-banner:hover { transform: translateY(-2px); }
    .ic2 { width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center; background: rgba(255,255,255,.18); }
    .txt { display: flex; flex-direction: column; flex: 1; }
    .txt small { opacity: .85; margin-top: 2px; }
  `],
})
export class DashboardComponent implements OnInit {
  private svc = inject(DocumentsService);
  stats = signal<Stats | null>(null);
  fmt = formatSize;

  ngOnInit() {
    this.svc.stats().subscribe(s => this.stats.set(s));
  }
}
