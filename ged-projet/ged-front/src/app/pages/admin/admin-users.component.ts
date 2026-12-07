import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { AdminService } from '../../core/admin.service';
import { AuthService } from '../../core/auth.service';
import { User } from '../../core/models';

@Component({
  selector: 'app-admin-users',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule, MatSlideToggleModule, MatTableModule],
  template: `
    <div class="page">
      <div class="head">
        <h1>Utilisateurs</h1>
        <button mat-flat-button class="btn-primary" (click)="showForm = !showForm">
          <mat-icon>{{ showForm ? 'close' : 'person_add' }}</mat-icon> {{ showForm ? 'Fermer' : 'Nouvel utilisateur' }}
        </button>
      </div>

      @if (showForm) {
        <form class="panel newu" (ngSubmit)="create()">
          <mat-form-field appearance="outline"><mat-label>Nom</mat-label><input matInput name="n" [(ngModel)]="f.name" required></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>E-mail</mat-label><input matInput type="email" name="e" [(ngModel)]="f.email" required></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Mot de passe (6 car. min)</mat-label><input matInput type="password" name="p" [(ngModel)]="f.password" required></mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Rôle</mat-label>
            <mat-select name="r" [(ngModel)]="f.role">
              <mat-option value="user">Utilisateur</mat-option>
              <mat-option value="admin">Administrateur</mat-option>
            </mat-select>
          </mat-form-field>
          <button mat-flat-button class="btn-primary" type="submit" [disabled]="!f.name || !f.email || !f.password">Créer</button>
        </form>
      }

      <table mat-table [dataSource]="users()" class="mat-elevation-z2">
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef>Utilisateur</th>
          <td mat-cell *matCellDef="let u"><b>{{ u.name }}</b><div class="sub">{{ u.email }}</div></td>
        </ng-container>
        <ng-container matColumnDef="role">
          <th mat-header-cell *matHeaderCellDef>Rôle</th>
          <td mat-cell *matCellDef="let u">
            <mat-select class="rolesel" [value]="u.role" (selectionChange)="setRole(u, $event.value)" [disabled]="isMe(u)">
              <mat-option value="user">Utilisateur</mat-option>
              <mat-option value="admin">Administrateur</mat-option>
            </mat-select>
          </td>
        </ng-container>
        <ng-container matColumnDef="docs">
          <th mat-header-cell *matHeaderCellDef>Documents</th>
          <td mat-cell *matCellDef="let u">{{ u.documents_count }}</td>
        </ng-container>
        <ng-container matColumnDef="since">
          <th mat-header-cell *matHeaderCellDef>Créé le</th>
          <td mat-cell *matCellDef="let u">{{ (u.created_at ?? '').slice(0, 10) }}</td>
        </ng-container>
        <ng-container matColumnDef="active">
          <th mat-header-cell *matHeaderCellDef>Compte actif</th>
          <td mat-cell *matCellDef="let u">
            <mat-slide-toggle [checked]="u.is_active" [disabled]="isMe(u)" (change)="setActive(u, $event.checked)"></mat-slide-toggle>
          </td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let u">
            <button mat-icon-button title="Supprimer" [disabled]="isMe(u)" (click)="remove(u)"><mat-icon>delete</mat-icon></button>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="cols"></tr>
        <tr mat-row *matRowDef="let row; columns: cols"></tr>
      </table>
    </div>
  `,
  styles: [`
    .newu { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; align-items: baseline; margin-bottom: 18px; }
    .rolesel { max-width: 150px; font-size: 14px; }
  `],
})
export class AdminUsersComponent implements OnInit {
  private svc = inject(AdminService);
  private auth = inject(AuthService);
  private snack = inject(MatSnackBar);

  users = signal<User[]>([]);
  cols = ['name', 'role', 'docs', 'since', 'active', 'actions'];
  showForm = false;
  f = { name: '', email: '', password: '', role: 'user' };

  ngOnInit() { this.load(); }

  isMe(u: User) { return u.id === this.auth.user()?.id; }

  load() { this.svc.users().subscribe({ next: u => this.users.set(u), error: e => this.notify(e.message) }); }

  create() {
    this.svc.createUser(this.f).subscribe({
      next: () => { this.notify('Utilisateur créé.'); this.f = { name: '', email: '', password: '', role: 'user' }; this.showForm = false; this.load(); },
      error: e => this.notify(e.message),
    });
  }

  setRole(u: User, role: string) {
    this.svc.updateUser(u.id, { role }).subscribe({
      next: () => { this.notify('Rôle mis à jour.'); this.load(); },
      error: e => { this.notify(e.message); this.load(); },
    });
  }

  setActive(u: User, is_active: boolean) {
    this.svc.updateUser(u.id, { is_active }).subscribe({
      next: () => { this.notify(is_active ? 'Compte activé.' : 'Compte désactivé.'); this.load(); },
      error: e => { this.notify(e.message); this.load(); },
    });
  }

  remove(u: User) {
    if (!confirm('Supprimer ' + u.name + ' et tous ses documents ?')) return;
    this.svc.deleteUser(u.id).subscribe({
      next: () => { this.notify('Utilisateur supprimé.'); this.load(); },
      error: e => this.notify(e.message),
    });
  }

  private notify(m: string) { this.snack.open(m, 'OK', { duration: 3500 }); }
}
