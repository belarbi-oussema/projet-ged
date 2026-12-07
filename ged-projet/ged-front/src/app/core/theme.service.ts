import { Injectable, signal } from '@angular/core';

export interface Palette {
  id: string;
  name: string;
  primary: string;
  dark: string;
  navy: string;
  navy2: string;
  accent: string;
}

export const PALETTES: Palette[] = [
  { id: 'ocean',   name: 'Océan',     primary: '#2563eb', dark: '#1d4ed8', navy: '#0b1f3f', navy2: '#14305e', accent: '#06b6d4' },
  { id: 'emerald', name: 'Émeraude',  primary: '#059669', dark: '#047857', navy: '#052e2b', navy2: '#064e3b', accent: '#84cc16' },
  { id: 'violet',  name: 'Violet',    primary: '#7c3aed', dark: '#6d28d9', navy: '#1e1145', navy2: '#2e1b6b', accent: '#ec4899' },
  { id: 'ruby',    name: 'Rubis',     primary: '#e11d48', dark: '#be123c', navy: '#3b0a1a', navy2: '#5c1229', accent: '#f59e0b' },
  { id: 'amber',   name: 'Ambre',     primary: '#d97706', dark: '#b45309', navy: '#2a1604', navy2: '#44250a', accent: '#14b8a6' },
  { id: 'slate',   name: 'Ardoise',   primary: '#475569', dark: '#334155', navy: '#0f172a', navy2: '#1e293b', accent: '#38bdf8' },
];

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly palettes = PALETTES;
  readonly paletteId = signal<string>(this.read('ged-palette', 'ocean'));
  readonly dark = signal<boolean>(this.read('ged-dark', '0') === '1');

  constructor() {
    this.apply();
  }

  setPalette(id: string) {
    this.paletteId.set(id);
    this.write('ged-palette', id);
    this.apply();
  }

  setDark(v: boolean) {
    this.dark.set(v);
    this.write('ged-dark', v ? '1' : '0');
    this.apply();
  }

  private apply() {
    const p = PALETTES.find(x => x.id === this.paletteId()) ?? PALETTES[0];
    const root = document.documentElement;
    const set = (k: string, v: string) => root.style.setProperty(k, v);
    const dark = this.dark();

    set('--ged-primary', p.primary);
    set('--ged-primary-dark', p.dark);
    set('--ged-navy', p.navy);
    set('--ged-navy-2', p.navy2);
    set('--ged-accent', p.accent);
    set('--ged-soft', dark
      ? 'color-mix(in srgb, ' + p.primary + ' 28%, #0b1220)'
      : 'color-mix(in srgb, ' + p.primary + ' 13%, white)');

    set('--mat-sys-primary', p.primary);
    set('--mat-sys-primary-container', 'var(--ged-soft)');
    set('--mat-sys-on-primary-container', dark ? '#f1f5f9' : p.dark);

    root.dataset['theme'] = dark ? 'dark' : 'light';
  }

  private read(key: string, fallback: string): string {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  }

  private write(key: string, value: string) {
    try { localStorage.setItem(key, value); } catch { /* ignore */ }
  }
}
