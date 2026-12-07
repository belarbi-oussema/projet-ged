import { Component, computed, input } from '@angular/core';
import { CountItem } from '../core/models';

@Component({
  selector: 'app-bars',
  template: `
    @if (!items().length) { <p class="empty">Aucune donnée.</p> }
    @else if (mode() === 'h') {
      <div class="h">
        @for (it of items(); track it.label) {
          <div class="row">
            <span class="lab" [title]="it.label">{{ it.label }}</span>
            <span class="track"><span class="fill" [style.width.%]="pct(it.value)"></span></span>
            <span class="val">{{ it.value }}</span>
          </div>
        }
      </div>
    } @else {
      <div class="v">
        @for (it of items(); track it.label) {
          <div class="col">
            <span class="val">{{ it.value }}</span>
            <span class="bar" [style.height.%]="pct(it.value)"></span>
            <span class="lab">{{ it.label }}</span>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .empty { color: var(--ged-muted); margin: 8px 0; font-size: 14px; }
    .h { display: grid; gap: 12px; }
    .row { display: grid; grid-template-columns: 130px 1fr 36px; gap: 12px; align-items: center; font-size: 13.5px; }
    .lab { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ged-text); }
    .track { height: 10px; border-radius: 999px; background: var(--ged-soft); overflow: hidden; }
    .fill { display: block; height: 100%; border-radius: 999px; min-width: 4px;
            background: linear-gradient(90deg, var(--ged-primary), var(--ged-accent)); transition: width .6s ease; }
    .val { font-weight: 700; text-align: right; color: var(--ged-text); }
    .v { display: flex; align-items: flex-end; gap: 14px; height: 190px; padding-top: 6px; }
    .col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 6px; }
    .col .bar { width: 100%; max-width: 46px; min-height: 4px; border-radius: 8px 8px 3px 3px;
                background: linear-gradient(180deg, var(--ged-accent), var(--ged-primary)); transition: height .6s ease; }
    .col .lab { font-size: 11.5px; color: var(--ged-muted); }
    .col .val { font-size: 12.5px; }
  `],
})
export class BarsComponent {
  items = input<CountItem[]>([]);
  mode = input<'h' | 'v'>('h');
  private max = computed(() => Math.max(1, ...this.items().map(i => i.value)));
  pct(v: number) { return Math.round((v / this.max()) * 100); }
}
