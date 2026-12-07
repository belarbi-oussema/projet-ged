import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DocumentsService, UploadResult } from '../core/documents.service';
import { Category } from '../core/models';

@Component({
  selector: 'app-upload',
  imports: [FormsModule, RouterLink, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  template: `
    <div class="page narrow">
      <h1>Déposer un document</h1>

      @if (result(); as r) {
        <div class="panel result">
          <div class="rh"><mat-icon>auto_awesome</mat-icon>
            <div><b>Analyse IA terminée</b>
              <div class="sub">{{ r.ai_mode === 'claude' ? 'Générée par Claude' : 'Analyse locale (hors-ligne)' }}</div></div>
          </div>
          <p class="sum">{{ r.ai_summary }}</p>
          <div>
            @for (t of r.ai_tags ?? []; track t) { <span class="chip">{{ t }}</span> }
          </div>
          <p class="cat">Catégorie : <b>{{ r.category?.name ?? 'non classé' }}</b></p>
          @if (r.expires_at) { <p class="cat">Date d’échéance : <b>{{ r.expires_at.slice(0, 10) }}</b></p> }
          <div class="btns">
            <a mat-flat-button class="btn-primary" routerLink="/documents">Voir mes documents</a>
            <button mat-stroked-button (click)="reset()">Déposer un autre fichier</button>
          </div>
        </div>
      } @else {
        <mat-card>
          <mat-card-content>
            <form (ngSubmit)="submit()" class="form">
              <input #fi type="file" hidden (change)="onFile($event)">
              <div class="drop" (click)="fi.click()" (dragover)="$event.preventDefault()" (drop)="onDrop($event)">
                <mat-icon>cloud_upload</mat-icon>
                <b>{{ file?.name ?? 'Cliquez ou glissez un fichier ici' }}</b>
                <span class="sub">L'IA lit les documents textuels et le texte des SVG. L'analyse visuelle des PNG/JPEG/GIF/WebP demande une clé Anthropic ; l'OCR hors-ligne nécessite Tesseract.</span>
              </div>

              <mat-form-field appearance="outline">
                <mat-label>Titre</mat-label>
                <input matInput name="title" [(ngModel)]="title" required>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Description</mat-label>
                <textarea matInput rows="3" name="description" [(ngModel)]="description"></textarea>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Catégorie</mat-label>
                <mat-select name="category" [(ngModel)]="categoryId">
                  <mat-option [value]="null">✨ Automatique (suggérée par l'IA)</mat-option>
                  @for (c of categories(); track c.id) {
                    <mat-option [value]="c.id">{{ c.name }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Date d’échéance (facultative)</mat-label>
                <input matInput type="date" name="expiresAt" [(ngModel)]="expiresAt">
                <mat-hint>Une notification sera créée 30 jours avant cette date.</mat-hint>
              </mat-form-field>
              <button mat-flat-button type="submit" class="btn-primary go" [disabled]="!file || !title || loading">
                {{ loading ? 'Analyse en cours…' : 'Enregistrer et analyser' }}
              </button>
            </form>
          </mat-card-content>
        </mat-card>
      }
    </div>
  `,
  styles: [`
    .drop { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; cursor: pointer;
            border: 2px dashed var(--ged-primary); border-radius: 16px; padding: 28px 16px; margin-bottom: 8px;
            background: var(--ged-soft); transition: transform .15s; }
    .drop:hover { transform: scale(1.01); }
    .drop mat-icon { font-size: 40px; width: 40px; height: 40px; color: var(--ged-primary); }
    .go { height: 46px; }
    .result .rh { display: flex; gap: 12px; align-items: center; margin-bottom: 8px; }
    .result .rh mat-icon { color: var(--ged-accent); font-size: 30px; width: 30px; height: 30px; }
    .sum { line-height: 1.55; }
    .cat { margin: 14px 0; }
    .btns { display: flex; gap: 12px; flex-wrap: wrap; }
  `],
})
export class UploadComponent implements OnInit {
  private svc = inject(DocumentsService);
  private router = inject(Router);
  private snack = inject(MatSnackBar);

  categories = signal<Category[]>([]);
  result = signal<UploadResult | null>(null);
  title = '';
  description = '';
  categoryId: string | null = null;
  expiresAt = '';
  file: File | null = null;
  loading = false;

  ngOnInit() {
    this.svc.categories().subscribe(c => this.categories.set(c));
  }

  onFile(ev: Event) {
    this.setFile((ev.target as HTMLInputElement).files?.[0] ?? null);
  }

  onDrop(ev: DragEvent) {
    ev.preventDefault();
    this.setFile(ev.dataTransfer?.files?.[0] ?? null);
  }

  private setFile(f: File | null) {
    this.file = f;
    if (f && !this.title) this.title = f.name.replace(/\.[^.]+$/, '');
  }

  reset() {
    this.result.set(null);
    this.file = null;
    this.title = '';
    this.description = '';
    this.categoryId = null;
    this.expiresAt = '';
    this.loading = false;
  }

  submit() {
    if (!this.file) return;
    this.loading = true;
    this.svc
      .upload(
        this.file,
        this.title,
        this.description || undefined,
        this.categoryId ?? undefined,
        this.expiresAt ? `${this.expiresAt} 00:00:00` : undefined
      )
      .subscribe({
        next: r => {
          this.loading = false;
          this.result.set(r);
          this.snack.open('Document enregistré.', 'OK', { duration: 3000 });
        },
        error: e => {
          this.loading = false;
          this.snack.open(e.message, 'OK', { duration: 5000 });
        },
      });
  }
}
