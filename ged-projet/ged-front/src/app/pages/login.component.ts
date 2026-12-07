import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../core/auth.service';
import { ThemePickerComponent } from './theme-picker.component';
import { LoginBrandComponent } from './login-brand.component';

@Component({
  selector: 'app-login',
  imports: [
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    ThemePickerComponent,
    LoginBrandComponent,
  ],
  template: `
    <div class="wrap">
      <app-login-brand />
      <section class="panel2">
        <div class="tp"><app-theme-picker /></div>
        <div class="box">
          <div class="login-motion" aria-hidden="true">
            <div class="motion-folder"><mat-icon>folder_open</mat-icon></div>
            <div class="motion-file file-one"><mat-icon>description</mat-icon></div>
            <div class="motion-file file-two"><mat-icon>picture_as_pdf</mat-icon></div>
            <div class="motion-file file-three"><mat-icon>image</mat-icon></div>
            <span class="motion-caption">Vos documents, bien organisés</span>
          </div>
          <p class="login-eyebrow">VOTRE ESPACE DOCUMENTAIRE</p>
          <h2>Heureux de vous retrouver</h2>
          <p class="sub2">Connectez-vous pour retrouver et gérer vos documents.</p>
          <form (ngSubmit)="submit()" class="form" [attr.aria-busy]="loading">
            <mat-form-field appearance="outline">
              <mat-label>E-mail</mat-label>
              <mat-icon matPrefix>mail</mat-icon>
              <input matInput type="email" name="email" autocomplete="username" [(ngModel)]="email" required>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Mot de passe</mat-label>
              <mat-icon matPrefix>lock</mat-icon>
              <input matInput type="password" name="password" autocomplete="current-password" [(ngModel)]="password" required>
            </mat-form-field>
            @if (error) { <p class="err" role="alert">{{ error }}</p> }
            <button mat-flat-button type="submit" class="go btn-primary" [disabled]="loading">
              <mat-icon>login</mat-icon>{{ loading ? 'Connexion…' : 'Se connecter' }}
            </button>
          </form>
          <div class="hint">
            <mat-icon>info</mat-icon>
            <p><strong>Accès de démonstration</strong><br>
              admin&#64;ged.test ou user&#64;ged.test — mot de passe : <b>password</b>
            </p>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .wrap { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(420px, .92fr); min-height: 100vh; }
    .panel2 { position: relative; display: grid; place-items: center; background: var(--ged-bg); padding: 52px clamp(24px, 5vw, 72px) 28px; }
    .tp { position: absolute; top: 16px; right: 20px; color: var(--ged-text); }
    .box { width: 100%; max-width: 400px; }
    .login-eyebrow { color: var(--ged-primary); font-size: 10px; font-weight: 700; letter-spacing: .14em; margin: 0 0 8px; }
    h2 { font-size: 1.8rem; line-height: 1.2; margin: 0; font-weight: 700; letter-spacing: -.025em; }
    .sub2 { color: var(--ged-muted); margin: 8px 0 24px; line-height: 1.5; }
    .form { display: grid; gap: 2px; }
    .go { width: 100%; height: 48px; font-size: 1rem; }
    .go mat-icon { margin-right: 8px; }
    .err { color: #b91c1c; background: #fee2e2; padding: 10px 12px; border-radius: 8px; margin: 0 0 8px; font-size: 14px; }
    .hint {
      display: flex; align-items: flex-start; gap: 9px; margin-top: 20px; padding: 12px;
      border: 1px solid var(--ged-border); border-radius: 12px; background: var(--ged-surface);
      color: var(--ged-muted); font-size: 11.5px; line-height: 1.55;
    }
    .hint mat-icon { flex: 0 0 17px; color: var(--ged-primary); font-size: 17px; width: 17px; height: 17px; margin-top: 1px; }
    .hint p { margin: 0; }
    .hint strong { color: var(--ged-text); }
    .login-motion {
      position: relative; height: 116px; width: 100%; margin: 0 0 28px; overflow: hidden;
      border: 1px solid var(--ged-border); border-radius: 16px;
      background: linear-gradient(135deg, var(--ged-surface), color-mix(in srgb, var(--ged-accent) 9%, var(--ged-surface)));
    }
    .login-motion::before {
      content: ''; position: absolute; width: 110px; height: 110px; top: 3px; right: 10%;
      border-radius: 50%; background: color-mix(in srgb, var(--ged-accent) 12%, transparent);
      filter: blur(2px); animation: archive-glow 3.6s ease-in-out infinite;
    }
    .motion-folder {
      position: absolute; right: 14%; top: 34px; z-index: 1; color: var(--ged-primary);
      filter: drop-shadow(0 5px 8px color-mix(in srgb, var(--ged-primary) 24%, transparent));
      animation: folder-receive 3.6s ease-in-out infinite;
    }
    .motion-folder mat-icon { width: 48px; height: 48px; font-size: 48px; }
    .motion-file {
      position: absolute; top: 32px; left: 24%; z-index: 2; display: grid; place-items: center; opacity: 0;
      width: 30px; height: 38px; border: 1px solid var(--ged-border); border-radius: 7px;
      background: var(--ged-surface); box-shadow: 0 4px 10px rgba(15, 23, 42, .12);
      animation: file-to-archive 3.6s ease-in-out infinite;
    }
    .motion-file mat-icon { width: 18px; height: 18px; font-size: 18px; color: var(--ged-accent); }
    .file-one { --delay: 0s; }
    .file-two { --delay: 1.2s; }
    .file-three { --delay: 2.4s; }
    .motion-file { animation-delay: var(--delay); }
    .motion-caption {
      position: absolute; left: 18px; bottom: 12px; color: var(--ged-muted);
      font-size: 11px; font-weight: 600; letter-spacing: .03em;
    }
    @keyframes file-to-archive {
      0%, 8% { left: 24%; opacity: 0; transform: translateY(6px) scale(.75) rotate(-8deg); }
      18% { opacity: 1; transform: translateY(0) scale(1) rotate(0); }
      64% { left: 68%; opacity: 1; transform: translateY(-4px) scale(.85) rotate(5deg); }
      76%, 100% { left: 72%; opacity: 0; transform: translateY(-3px) scale(.35) rotate(12deg); }
    }
    @keyframes folder-receive {
      0%, 62%, 100% { transform: scale(1); }
      68%, 76% { transform: scale(1.08); }
    }
    @keyframes archive-glow {
      0%, 58%, 100% { opacity: .35; transform: scale(.88); }
      70% { opacity: .9; transform: scale(1.08); }
    }
    @media (max-width: 960px) {
      .wrap { grid-template-columns: minmax(0, 1fr) minmax(380px, .95fr); }
    }
    @media (max-width: 800px) {
      .wrap { grid-template-columns: 1fr; }
      .panel2 { padding: 32px 24px 40px; }
    }
    @media (max-width: 480px) {
      .panel2 { padding: 28px 20px 36px; }
      .login-motion { height: 102px; margin-bottom: 22px; }
      .motion-folder { top: 26px; }
      .motion-file { top: 26px; }
      .hint { font-size: 11px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .login-motion::before, .motion-folder, .motion-file { animation: none; }
      .motion-file { opacity: .75; }
    }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = 'admin@ged.test';
  password = 'password';
  error = '';
  loading = false;

  submit() {
    this.loading = true;
    this.error = '';
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: e => { this.error = e.message; this.loading = false; },
    });
  }
}
