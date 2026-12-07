import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { ThemeService } from '../core/theme.service';

@Component({
  selector: 'app-theme-picker',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  template: `
    <button mat-icon-button [matMenuTriggerFor]="m" title="Couleurs de l'interface" class="trigger">
      <mat-icon>palette</mat-icon>
    </button>
    <mat-menu #m="matMenu" xPosition="before">
      <div class="tp" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()" tabindex="-1">
        <div class="ttl">Couleur de l'interface</div>
        <div class="sw">
          @for (p of t.palettes; track p.id) {
            <button type="button" class="dot" [class.sel]="t.paletteId() === p.id"
                    [style.background]="'linear-gradient(135deg,' + p.primary + ' 45%,' + p.navy2 + ')'"
                    [title]="p.name" (click)="t.setPalette(p.id)">
              @if (t.paletteId() === p.id) { <mat-icon>check</mat-icon> }
            </button>
          }
        </div>
        <div class="ttl">Mode</div>
        <div class="modes">
          <button type="button" class="mode" [class.sel]="!t.dark()" (click)="t.setDark(false)">
            <mat-icon>light_mode</mat-icon> Clair
          </button>
          <button type="button" class="mode" [class.sel]="t.dark()" (click)="t.setDark(true)">
            <mat-icon>dark_mode</mat-icon> Sombre
          </button>
        </div>
      </div>
    </mat-menu>
  `,
  styles: [`
    .trigger { color: inherit; }
    .tp { padding: 14px 16px; width: 248px; }
    .ttl { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em;
           color: var(--ged-muted); margin: 2px 0 10px; }
    .sw { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 16px; }
    .dot { width: 30px; height: 30px; border-radius: 50%; border: 2px solid transparent; cursor: pointer;
           display: grid; place-items: center; color: #fff; padding: 0; transition: transform .15s; }
    .dot:hover { transform: scale(1.12); }
    .dot.sel { border-color: var(--ged-text); box-shadow: 0 0 0 2px var(--ged-surface) inset; }
    .dot mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .modes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .mode { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 8px; cursor: pointer;
            border-radius: 10px; border: 1px solid var(--ged-border); background: transparent; color: var(--ged-text);
            font: inherit; font-size: 13px; font-weight: 500; }
    .mode.sel { border-color: var(--ged-primary); background: var(--ged-soft); color: var(--ged-primary); }
    .mode mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `],
})
export class ThemePickerComponent {
  t = inject(ThemeService);
}
