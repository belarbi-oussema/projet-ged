import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { DocumentsService } from '../core/documents.service';
import { formatSize } from '../core/format';
import { Category, Doc, DocumentShare, DocumentVersion, User } from '../core/models';

type DocumentDialog = { document: Doc; mode: 'share' | 'versions' | 'expiry' };

@Component({
  selector: 'app-documents',
  imports: [
    FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule,
    MatInputModule, MatPaginatorModule, MatSelectModule, MatTableModule,
  ],
  template: `
    <div class="page">
      <div class="head">
        <h1>Documents</h1>
        <a mat-flat-button class="btn-primary" routerLink="/upload"><mat-icon>upload</mat-icon> Déposer</a>
      </div>

      <div class="filters">
        <mat-form-field appearance="outline">
          <mat-label>Rechercher (titre, contenu, mots-clés IA)</mat-label>
          <input matInput [(ngModel)]="search" (keyup.enter)="reload()">
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Statut</mat-label>
          <mat-select [(ngModel)]="status" (selectionChange)="reload()">
            <mat-option value="">Tous</mat-option>
            <mat-option value="active">Actifs</mat-option>
            <mat-option value="archived">Archivés</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Catégorie</mat-label>
          <mat-select [(ngModel)]="categoryId" (selectionChange)="reload()">
            <mat-option [value]="null">Toutes</mat-option>
            @for (c of categories(); track c.id) {
              <mat-option [value]="c.id">{{ c.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Type de fichier</mat-label>
          <mat-select [(ngModel)]="fileType" (selectionChange)="reload()">
            <mat-option value="">Tous les types</mat-option>
            <mat-option value="pdf">PDF</mat-option>
            <mat-option value="image">Images</mat-option>
            <mat-option value="office">Word / Excel / PowerPoint</mat-option>
            <mat-option value="text">Fichiers texte</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Accès</mat-label>
          <mat-select [(ngModel)]="visibility" (selectionChange)="reload()">
            <mat-option value="">Tous les documents accessibles</mat-option>
            <mat-option value="owned">Mes documents</mat-option>
            <mat-option value="shared">Partagés avec moi</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Déposés depuis le</mat-label>
          <input matInput type="date" name="dateFrom" [(ngModel)]="dateFrom">
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Déposés jusqu’au</mat-label>
          <input matInput type="date" name="dateTo" [(ngModel)]="dateTo">
        </mat-form-field>
        <button mat-stroked-button (click)="toggleFav()" [class.favon]="onlyStarred">
          <mat-icon>{{ onlyStarred ? 'star' : 'star_border' }}</mat-icon> Favoris
        </button>
        <button mat-stroked-button (click)="reload()"><mat-icon>search</mat-icon> Rechercher</button>
        <button mat-button (click)="resetFilters()">Effacer les filtres</button>
      </div>

      <table mat-table [dataSource]="items()" class="mat-elevation-z2">
        <ng-container matColumnDef="star">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let d">
            @if (d.can_manage) {
              <button mat-icon-button [title]="d.starred ? 'Retirer des favoris' : 'Ajouter aux favoris'" (click)="star(d)"
                      [class.stared]="d.starred"><mat-icon>{{ d.starred ? 'star' : 'star_border' }}</mat-icon></button>
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="title">
          <th mat-header-cell *matHeaderCellDef>Titre</th>
          <td mat-cell *matCellDef="let d" class="tcell">
            <b>{{ d.title }}</b>
            <div class="sub">{{ d.original_name }}</div>
            @if (d.ai_summary) {
              <div class="ai-note"><mat-icon class="ai-mark">auto_awesome</mat-icon> {{ d.ai_summary }}</div>
            }
            @for (t of d.ai_tags ?? []; track t) { <span class="chip">{{ t }}</span> }
          </td>
        </ng-container>
        <ng-container matColumnDef="category">
          <th mat-header-cell *matHeaderCellDef>Catégorie</th>
          <td mat-cell *matCellDef="let d">{{ d.category?.name ?? '-' }}</td>
        </ng-container>
        <ng-container matColumnDef="size">
          <th mat-header-cell *matHeaderCellDef>Taille</th>
          <td mat-cell *matCellDef="let d">{{ fmt(d.size) }}</td>
        </ng-container>
        <ng-container matColumnDef="owner">
          <th mat-header-cell *matHeaderCellDef>Propriétaire</th>
          <td mat-cell *matCellDef="let d">{{ d.user?.name ?? '-' }}</td>
        </ng-container>
        <ng-container matColumnDef="date">
          <th mat-header-cell *matHeaderCellDef>Date</th>
          <td mat-cell *matCellDef="let d">{{ d.created_at.slice(0, 16) }}</td>
        </ng-container>
        <ng-container matColumnDef="expiry">
          <th mat-header-cell *matHeaderCellDef>Échéance</th>
          <td mat-cell *matCellDef="let d">{{ d.expires_at?.slice(0, 10) ?? '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Statut</th>
          <td mat-cell *matCellDef="let d">
            @if (d.status === 'active') { <span class="badge">Actif</span> }
            @else { <span class="badge arch">Archivé</span> }
          </td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let d" class="acts">
            @if (d.can_download) {
              <button mat-icon-button title="Télécharger" (click)="svc.download(d)"><mat-icon>download</mat-icon></button>
            }
            @if (d.can_manage) {
              <button mat-icon-button title="Historique des versions" (click)="openVersions(d)"><mat-icon>history</mat-icon></button>
              <button mat-icon-button title="Partager" (click)="openShare(d)"><mat-icon>share</mat-icon></button>
              <button mat-icon-button title="Gérer la date d’échéance" (click)="openExpiry(d)"><mat-icon>event</mat-icon></button>
              <button mat-icon-button title="Ré-analyser avec l'IA" (click)="reanalyze(d)"><mat-icon>auto_awesome</mat-icon></button>
              @if (d.status === 'active') {
                <button mat-icon-button title="Archiver" (click)="toggle(d)"><mat-icon>archive</mat-icon></button>
              } @else {
                <button mat-icon-button title="Restaurer" (click)="toggle(d)"><mat-icon>unarchive</mat-icon></button>
              }
              <button mat-icon-button title="Supprimer" (click)="remove(d)"><mat-icon>delete</mat-icon></button>
            }
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="cols"></tr>
        <tr mat-row *matRowDef="let row; columns: cols"></tr>
      </table>

      @if (!items().length) { <p class="sub">Aucun document.</p> }

      <mat-paginator
        [length]="total()" [pageSize]="pageSize" [pageIndex]="pageIndex"
        [pageSizeOptions]="[10, 25, 50]" (page)="onPage($event)" />

      <input #versionFile type="file" hidden (change)="uploadVersion($event)">
      @if (dialog(); as active) {
        <div class="overlay" (click)="closeDialog()">
          <section class="feature-dialog" role="dialog" aria-modal="true"
            [attr.aria-label]="active.mode === 'share' ? 'Partager le document' : active.mode === 'versions' ? 'Historique des versions' : 'Date d’échéance'"
            (click)="$event.stopPropagation()">
            <div class="dialog-head">
              <div><h2>{{ active.mode === 'share' ? 'Partager le document' : active.mode === 'versions' ? 'Historique des versions' : 'Date d’échéance' }}</h2>
                <p class="sub">{{ active.document.title }}</p></div>
              <button mat-icon-button aria-label="Fermer" (click)="closeDialog()"><mat-icon>close</mat-icon></button>
            </div>

            @if (active.mode === 'share') {
              <div class="share-form">
                <mat-form-field appearance="outline">
                  <mat-label>Utilisateur</mat-label>
                  <mat-select [(ngModel)]="selectedUserId" name="shareUser">
                    @for (user of shareableUsers(); track user.id) {
                      <mat-option [value]="user.id">{{ user.name }} — {{ user.email }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Autorisation</mat-label>
                  <mat-select [(ngModel)]="sharePermission" name="sharePermission">
                    <mat-option value="view_download">Lecture et téléchargement</mat-option>
                    <mat-option value="view">Lecture seule</mat-option>
                  </mat-select>
                </mat-form-field>
                <button mat-flat-button class="btn-primary" [disabled]="!selectedUserId || featureBusy()" (click)="share(active.document)">
                  {{ featureBusy() ? 'Enregistrement…' : 'Partager' }}
                </button>
              </div>
              <div class="share-list">
                <h3>Personnes autorisées</h3>
                @for (share of shares(); track share.id) {
                  <div class="share-row">
                    <span><b>{{ share.user.name }}</b><small>{{ share.user.email }} · {{ share.permission === 'view' ? 'Lecture seule' : 'Lecture et téléchargement' }}</small></span>
                    <button mat-icon-button title="Retirer l’accès" (click)="revokeShare(active.document, share.user.id)"><mat-icon>person_remove</mat-icon></button>
                  </div>
                } @empty {
                  <p class="sub">Aucun partage pour le moment.</p>
                }
              </div>
            }

            @if (active.mode === 'versions') {
              <div class="current-version">
                <mat-icon>description</mat-icon>
                <span><b>Version actuelle · v{{ active.document.version_number ?? 1 }}</b><small>{{ active.document.original_name }}</small></span>
              </div>
              <button mat-flat-button class="btn-primary add-version" [disabled]="featureBusy()" (click)="versionFile.click()">
                <mat-icon>upload</mat-icon> Déposer une nouvelle version
              </button>
              <div class="version-list">
                @for (version of versions(); track version.id) {
                  <div class="version-row">
                    <span><b>Version {{ version.version_number }}</b><small>{{ version.original_name }} · {{ version.created_at.slice(0, 10) }}@if (version.creator?.name) { · {{ version.creator?.name }} }</small></span>
                    <button mat-icon-button title="Restaurer cette version" (click)="restoreVersion(active.document, version)"><mat-icon>restore</mat-icon></button>
                  </div>
                } @empty {
                  <p class="sub">Aucune ancienne version. Déposez-en une nouvelle pour commencer l’historique.</p>
                }
              </div>
            }

            @if (active.mode === 'expiry') {
              <p class="sub">Une notification sera créée pour les personnes ayant accès au document, 30 jours avant l’échéance.</p>
              <mat-form-field appearance="outline" class="expiry-field">
                <mat-label>Date d’échéance</mat-label>
                <input matInput type="date" name="expiryInput" [(ngModel)]="expiryInput">
              </mat-form-field>
              <div class="dialog-actions">
                <button mat-button (click)="saveExpiry(active.document, null)">Effacer la date</button>
                <button mat-flat-button class="btn-primary" [disabled]="featureBusy()" (click)="saveExpiry(active.document, expiryInput)">
                  Enregistrer
                </button>
              </div>
            }
          </section>
        </div>
      }
    </div>
  `,
  styles: [`
    .tcell { padding: 12px 8px !important; max-width: 420px; }
    .stared { color: #f59e0b; }
    .favon { color: #f59e0b; border-color: #f59e0b; }
    .acts { white-space: nowrap; }
    .filters mat-form-field { min-width: 150px; }
    .overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 20px; background: rgba(15, 23, 42, .55); }
    .feature-dialog { width: min(100%, 520px); max-height: min(86vh, 720px); overflow: auto; padding: 24px; border: 1px solid var(--ged-border); border-radius: 18px; background: var(--ged-surface); color: var(--ged-text); box-shadow: 0 24px 70px rgba(0,0,0,.25); }
    .dialog-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 18px; }
    .dialog-head h2, .share-list h3 { margin: 0; font-size: 1.15rem; }
    .dialog-head .sub { margin: 5px 0 0; }
    .share-form { display: grid; gap: 4px; }
    .share-list, .version-list { display: grid; gap: 8px; margin-top: 20px; }
    .share-row, .version-row, .current-version { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid var(--ged-border); border-radius: 12px; }
    .share-row span, .version-row span, .current-version span { display: grid; gap: 3px; min-width: 0; }
    .share-row small, .version-row small, .current-version small { color: var(--ged-muted); overflow-wrap: anywhere; }
    .current-version { justify-content: flex-start; margin-bottom: 12px; background: var(--ged-soft); }
    .current-version mat-icon { color: var(--ged-primary); }
    .add-version { width: 100%; }
    .expiry-field { width: 100%; margin-top: 18px; }
    .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; }
    @media (max-width: 640px) { .feature-dialog { padding: 18px; } .filters mat-form-field { min-width: 100%; } }
  `],
})
export class DocumentsComponent implements OnInit {
  svc = inject(DocumentsService);
  private snack = inject(MatSnackBar);

  items = signal<Doc[]>([]);
  total = signal(0);
  categories = signal<Category[]>([]);
  dialog = signal<DocumentDialog | null>(null);
  shares = signal<DocumentShare[]>([]);
  versions = signal<DocumentVersion[]>([]);
  shareableUsers = signal<User[]>([]);
  featureBusy = signal(false);
  search = '';
  status = 'active';
  categoryId: string | null = null;
  fileType = '';
  visibility = '';
  dateFrom = '';
  dateTo = '';
  expiryInput = '';
  selectedUserId: string | null = null;
  sharePermission: DocumentShare['permission'] = 'view_download';
  onlyStarred = false;
  pageIndex = 0;
  pageSize = 10;
  cols = ['star', 'title', 'category', 'owner', 'size', 'date', 'expiry', 'status', 'actions'];
  fmt = formatSize;

  ngOnInit() {
    this.svc.categories().subscribe(c => this.categories.set(c));
    this.load();
  }

  reload() {
    this.pageIndex = 0;
    this.load();
  }

  toggleFav() {
    this.onlyStarred = !this.onlyStarred;
    this.reload();
  }

  resetFilters() {
    this.search = '';
    this.status = 'active';
    this.categoryId = null;
    this.fileType = '';
    this.visibility = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.onlyStarred = false;
    this.reload();
  }

  load() {
    this.svc
      .list({
        page: this.pageIndex + 1,
        first: this.pageSize,
        search: this.search || undefined,
        status: this.status || undefined,
        category_id: this.categoryId ?? undefined,
        starred: this.onlyStarred ? true : undefined,
        date_from: this.dateFrom || undefined,
        date_to: this.dateTo || undefined,
        file_type: this.fileType || undefined,
        visibility: this.visibility || undefined,
      })
      .subscribe({
        next: r => { this.items.set(r.data); this.total.set(r.paginatorInfo.total); },
        error: e => this.notify(e.message),
      });
  }

  onPage(e: PageEvent) {
    this.pageIndex = e.pageIndex;
    this.pageSize = e.pageSize;
    this.load();
  }

  star(d: Doc) {
    this.svc.toggleStar(d.id).subscribe({ next: () => this.load(), error: e => this.notify(e.message) });
  }

  reanalyze(d: Doc) {
    this.notify('Analyse IA en cours…');
    this.svc.reanalyze(d.id).subscribe({
      next: () => { this.notify('Analyse IA terminée.'); this.load(); },
      error: e => this.notify(e.message),
    });
  }

  toggle(d: Doc) {
    const target = d.status === 'active' ? 'archived' : 'active';
    this.svc.setStatus(d.id, target).subscribe({
      next: () => {
        this.notify(target === 'archived' ? 'Document archivé.' : 'Document restauré.');
        this.load();
      },
      error: e => this.notify(e.message),
    });
  }

  remove(d: Doc) {
    if (!confirm('Supprimer définitivement ce document ?')) return;
    this.svc.remove(d.id).subscribe({
      next: () => { this.notify('Document supprimé.'); this.load(); },
      error: e => this.notify(e.message),
    });
  }

  openShare(d: Doc) {
    this.dialog.set({ document: d, mode: 'share' });
    this.selectedUserId = null;
    this.sharePermission = 'view_download';
    this.shares.set([]);
    this.shareableUsers.set([]);
    this.svc.shareableUsers().subscribe({
      next: users => this.shareableUsers.set(users),
      error: e => this.notify(e.message),
    });
    this.loadShares(d.id);
  }

  share(d: Doc) {
    if (!this.selectedUserId || this.featureBusy()) return;
    this.featureBusy.set(true);
    this.svc.shareDocument(d.id, this.selectedUserId, this.sharePermission).subscribe({
      next: () => {
        this.featureBusy.set(false);
        this.selectedUserId = null;
        this.notify('Accès au document accordé.');
        this.loadShares(d.id);
      },
      error: e => { this.featureBusy.set(false); this.notify(e.message); },
    });
  }

  revokeShare(d: Doc, userId: string) {
    if (this.featureBusy() || !confirm('Retirer l’accès de cette personne ?')) return;
    this.featureBusy.set(true);
    this.svc.revokeShare(d.id, userId).subscribe({
      next: () => {
        this.featureBusy.set(false);
        this.notify('Accès retiré.');
        this.loadShares(d.id);
      },
      error: e => { this.featureBusy.set(false); this.notify(e.message); },
    });
  }

  openVersions(d: Doc) {
    this.dialog.set({ document: d, mode: 'versions' });
    this.versions.set([]);
    this.loadVersions(d.id);
  }

  uploadVersion(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const active = this.dialog();
    input.value = '';
    if (!file || !active || active.mode !== 'versions' || this.featureBusy()) return;

    this.featureBusy.set(true);
    this.svc.uploadVersion(active.document.id, file).subscribe({
      next: updated => {
        this.featureBusy.set(false);
        this.dialog.set({ document: updated, mode: 'versions' });
        this.notify('Nouvelle version enregistrée.');
        this.loadVersions(updated.id);
        this.load();
      },
      error: e => { this.featureBusy.set(false); this.notify(e.message); },
    });
  }

  restoreVersion(d: Doc, version: DocumentVersion) {
    if (this.featureBusy() || !confirm(`Restaurer la version ${version.version_number} ?`)) return;
    this.featureBusy.set(true);
    this.svc.restoreVersion(d.id, version.id).subscribe({
      next: updated => {
        this.featureBusy.set(false);
        this.dialog.set({ document: updated, mode: 'versions' });
        this.notify('Version restaurée.');
        this.loadVersions(updated.id);
        this.load();
      },
      error: e => { this.featureBusy.set(false); this.notify(e.message); },
    });
  }

  openExpiry(d: Doc) {
    this.expiryInput = d.expires_at?.slice(0, 10) ?? '';
    this.dialog.set({ document: d, mode: 'expiry' });
  }

  saveExpiry(d: Doc, expiresAt: string | null) {
    if (this.featureBusy()) return;
    this.featureBusy.set(true);
    this.svc.setExpiry(d.id, expiresAt || null).subscribe({
      next: updated => {
        this.featureBusy.set(false);
        this.dialog.set({ document: updated, mode: 'expiry' });
        this.expiryInput = updated.expires_at?.slice(0, 10) ?? '';
        this.notify(updated.expires_at ? 'Date d’échéance enregistrée.' : 'Date d’échéance effacée.');
        this.load();
      },
      error: e => { this.featureBusy.set(false); this.notify(e.message); },
    });
  }

  closeDialog() {
    if (this.featureBusy()) return;
    this.dialog.set(null);
  }

  private loadShares(documentId: string) {
    this.svc.shares(documentId).subscribe({
      next: shares => this.shares.set(shares),
      error: e => this.notify(e.message),
    });
  }

  private loadVersions(documentId: string) {
    this.svc.versions(documentId).subscribe({
      next: versions => this.versions.set(versions),
      error: e => this.notify(e.message),
    });
  }

  private notify(msg: string) {
    this.snack.open(msg, 'OK', { duration: 3500 });
  }
}
