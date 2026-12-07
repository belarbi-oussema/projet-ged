import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-login-brand',
  imports: [MatIconModule],
  template: `
    <section class="hero">
      <div class="brand">
        <span class="logo"><mat-icon>inventory_2</mat-icon></span>
        <span><strong>GED</strong><small>GESTION DOCUMENTAIRE</small></span>
      </div>
      <p class="eyebrow">UNE GESTION PLUS SIMPLE, AU QUOTIDIEN</p>
      <h1>Vos documents,<br><span>enfin bien organisés.</span></h1>
      <p class="hero-copy">
        Déposez, classez et retrouvez vos fichiers dans un seul espace, conçu pour vous faire gagner du temps.
      </p>
      <ul class="feature-list">
        <li><span class="feature-icon"><mat-icon>cloud_upload</mat-icon></span><span><strong>Déposez facilement</strong><small>Vos fichiers restent réunis au même endroit.</small></span></li>
        <li><span class="feature-icon"><mat-icon>auto_awesome</mat-icon></span><span><strong>Laissez l’IA vous aider</strong><small>Résumés, mots-clés et catégories en un instant.</small></span></li>
        <li><span class="feature-icon"><mat-icon>search</mat-icon></span><span><strong>Retrouvez l’essentiel</strong><small>Recherchez par nom ou dans le contenu.</small></span></li>
        <li><span class="feature-icon"><mat-icon>admin_panel_settings</mat-icon></span><span><strong>Gérez les accès</strong><small>Un espace dédié aux utilisateurs et administrateurs.</small></span></li>
      </ul>
      <p class="hero-note"><mat-icon>verified_user</mat-icon>Une GED claire, pratique et pensée pour votre équipe.</p>
    </section>
  `,
  styles: [`
    .hero {
      position: relative; isolation: isolate; overflow: hidden; display: flex; flex-direction: column; justify-content: center;
      padding: 48px clamp(40px, 7vw, 100px); color: #fff;
      background: radial-gradient(circle at 18% 12%, color-mix(in srgb, var(--ged-primary) 40%, transparent), transparent 42%),
        linear-gradient(145deg, var(--ged-navy), var(--ged-navy-2) 68%, var(--ged-primary-dark));
    }
    .hero::after {
      content: ''; position: absolute; z-index: -1; width: 340px; height: 340px; right: -170px; bottom: -180px;
      border: 1px solid rgba(255,255,255,.12); border-radius: 50%;
      box-shadow: 0 0 0 35px rgba(255,255,255,.025), 0 0 0 75px rgba(255,255,255,.02);
    }
    .brand { display: flex; align-items: center; gap: 13px; margin-bottom: 48px; }
    .brand > span:last-child { display: grid; gap: 3px; }
    .brand strong { font-size: 20px; letter-spacing: .08em; }
    .brand small { color: rgba(255,255,255,.66); font-size: 9px; font-weight: 700; letter-spacing: .14em; }
    .logo {
      width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center;
      background: linear-gradient(135deg, var(--ged-primary), var(--ged-accent)); box-shadow: 0 8px 22px rgba(0,0,0,.24);
    }
    .logo mat-icon { width: 26px; height: 26px; font-size: 26px; }
    .eyebrow { color: #a5f3fc; font-size: 11px; font-weight: 700; letter-spacing: .14em; margin: 0 0 14px; }
    h1 { font-size: clamp(2.4rem, 4vw, 3.7rem); line-height: 1.1; margin: 0; letter-spacing: -.045em; font-weight: 750; color: #fff; }
    h1 span { color: #a5f3fc; }
    .hero-copy { max-width: 470px; color: rgba(255,255,255,.75); font-size: 1.02rem; line-height: 1.7; margin: 20px 0 30px; }
    .feature-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; max-width: 500px; }
    .feature-list li { display: flex; align-items: center; gap: 13px; min-height: 48px; }
    .feature-icon {
      flex: 0 0 38px; width: 38px; height: 38px; display: grid; place-items: center; border-radius: 12px;
      color: #a5f3fc; background: rgba(255,255,255,.09); border: 1px solid rgba(255,255,255,.1);
    }
    .feature-icon mat-icon { width: 20px; height: 20px; font-size: 20px; }
    .feature-list li > span:last-child { display: grid; gap: 3px; }
    .feature-list strong { font-size: 13px; font-weight: 650; }
    .feature-list small { color: rgba(255,255,255,.66); font-size: 12px; line-height: 1.4; }
    .hero-note { display: flex; align-items: center; gap: 8px; margin: 34px 0 0; color: rgba(255,255,255,.62); font-size: 12px; }
    .hero-note mat-icon { color: #a5f3fc; font-size: 17px; width: 17px; height: 17px; }

    @media (max-width: 960px) { .hero { padding: 44px 36px; } }
    @media (max-width: 800px) {
      .hero { padding: 28px 24px 24px; }
      .brand { margin-bottom: 24px; }
      .eyebrow, .feature-list, .hero-note { display: none; }
      h1 { font-size: clamp(1.8rem, 6vw, 2.4rem); }
      .hero-copy { margin: 12px 0 0; font-size: .92rem; }
    }
    @media (max-width: 480px) { .hero { padding: 24px 20px 20px; } .brand { margin-bottom: 18px; } }
  `],
})
export class LoginBrandComponent {}
