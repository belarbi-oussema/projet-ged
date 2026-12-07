import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DocumentsService } from '../core/documents.service';
import { Category } from '../core/models';

@Component({
  selector: 'app-categories',
  imports: [FormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule],
  template: `
    <div class="page narrow">
      <h1>Cat&eacute;gories</h1>
      <form (ngSubmit)="add()" class="filters">
        <mat-form-field appearance="outline">
          <mat-label>Nouvelle cat&eacute;gorie</mat-label>
          <input matInput name="name" [(ngModel)]="name" required>
        </mat-form-field>
        <button mat-flat-button type="submit" [disabled]="!name">Ajouter</button>
      </form>

      @for (c of categories(); track c.id) {
        <mat-card class="row">
          <span>{{ c.name }} <span class="sub">({{ c.documents_count }} documents)</span></span>
          <span class="spacer"></span>
          <button mat-icon-button title="Supprimer" (click)="remove(c)"><mat-icon>delete</mat-icon></button>
        </mat-card>
      }
    </div>
  `,
  styles: [`.row { display: flex; align-items: center; padding: 8px 16px; margin-bottom: 8px; }`],
})
export class CategoriesComponent implements OnInit {
  private svc = inject(DocumentsService);
  private snack = inject(MatSnackBar);

  categories = signal<Category[]>([]);
  name = '';

  ngOnInit() {
    this.load();
  }

  load() {
    this.svc.categories().subscribe(c => this.categories.set(c));
  }

  add() {
    this.svc.createCategory(this.name).subscribe({
      next: () => { this.name = ''; this.load(); },
      error: e => this.snack.open(e.message, 'OK', { duration: 4000 }),
    });
  }

  remove(c: Category) {
    if (!confirm('Supprimer cette cat\u00e9gorie ?')) return;
    this.svc.removeCategory(c.id).subscribe({
      next: () => this.load(),
      error: e => this.snack.open(e.message, 'OK', { duration: 4000 }),
    });
  }
}