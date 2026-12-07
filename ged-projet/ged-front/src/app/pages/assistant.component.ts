import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DocumentsService } from '../core/documents.service';
import { Doc } from '../core/models';

interface Msg { from: 'me' | 'ai'; text: string; mode?: string; sources?: Doc[]; }

@Component({
  selector: 'app-assistant',
  imports: [FormsModule, MatButtonModule, MatIconModule],
  template: `
    <div class="page narrow">
      <h1>Assistant IA</h1>
      <p class="intro">Posez une question sur vos documents : titres, résumés, mots-clés et contenu sont analysés.</p>

      <div class="panel chat">
        @if (!msgs().length) {
          <div class="welcome">
            <mat-icon>auto_awesome</mat-icon>
            <p>Que cherchez-vous&nbsp;?</p>
            <div class="sugg">
              @for (s of suggestions; track s) {
                <button type="button" class="chipbtn" (click)="send(s)">{{ s }}</button>
              }
            </div>
          </div>
        }
        @for (m of msgs(); track $index) {
          <div class="msg" [class.me]="m.from === 'me'">
            <div class="bubble">
              <div class="txt">{{ m.text }}</div>
              @if (m.mode) { <span class="mode">{{ m.mode === 'claude' ? '✨ Claude' : 'IA locale' }}</span> }
              @if (m.sources?.length) {
                <div class="src">
                  @for (d of m.sources; track d.id) {
                    <button type="button" class="srcbtn" (click)="svc.download(d)" [title]="d.ai_summary ?? ''">
                      <mat-icon>description</mat-icon> {{ d.title }}
                    </button>
                  }
                </div>
              }
            </div>
          </div>
        }
        @if (loading()) { <div class="msg"><div class="bubble typing">L'IA réfléchit…</div></div> }
      </div>

      <form class="bar" (ngSubmit)="send(question)">
        <input name="q" [(ngModel)]="question" placeholder="Ex : Quelles factures contiennent la TVA ?" autocomplete="off">
        <button mat-flat-button class="btn-primary" type="submit" [disabled]="!question.trim() || loading()">
          <mat-icon>send</mat-icon> Envoyer
        </button>
      </form>
    </div>
  `,
  styles: [`
    .intro { margin: -12px 0 20px; color: var(--ged-muted); }
    .chat { min-height: 340px; max-height: 58vh; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; }
    .welcome { text-align: center; margin: auto; color: var(--ged-muted); }
    .welcome mat-icon { font-size: 44px; width: 44px; height: 44px; color: var(--ged-accent); }
    .sugg { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 8px; }
    .chipbtn, .srcbtn { cursor: pointer; font: inherit; border: 1px solid var(--ged-border); background: var(--ged-surface);
                        color: var(--ged-text); border-radius: 999px; padding: 7px 14px; font-size: 13px; transition: all .15s; }
    .chipbtn:hover, .srcbtn:hover { border-color: var(--ged-primary); background: var(--ged-soft); }
    .msg { display: flex; }
    .msg.me { justify-content: flex-end; }
    .bubble { max-width: 86%; padding: 12px 16px; border-radius: 16px 16px 16px 4px; background: var(--ged-soft); line-height: 1.55; }
    .me .bubble { background: linear-gradient(135deg, var(--ged-primary), var(--ged-primary-dark)); color: #fff; border-radius: 16px 16px 4px 16px; }
    .txt { white-space: pre-wrap; }
    .mode { display: inline-block; margin-top: 8px; font-size: 11px; font-weight: 700; color: var(--ged-muted); }
    .src { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .srcbtn { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; font-size: 12px; }
    .srcbtn mat-icon { font-size: 15px; width: 15px; height: 15px; }
    .typing { color: var(--ged-muted); font-style: italic; }
    .bar { display: flex; gap: 10px; margin-top: 14px; }
    .bar input { flex: 1; font: inherit; padding: 12px 16px; border-radius: 12px; border: 1px solid var(--ged-border);
                 background: var(--ged-surface); color: var(--ged-text); outline: none; }
    .bar .btn-primary { font-family: inherit; }
    .bar input:focus { border-color: var(--ged-primary); box-shadow: 0 0 0 3px var(--ged-soft); }
  `],
})
export class AssistantComponent {
  svc = inject(DocumentsService);
  msgs = signal<Msg[]>([]);
  loading = signal(false);
  question = '';
  suggestions = [
    'Combien de documents ai-je ?',
    'Quels sont mes derniers documents ?',
    'Trouve les contrats',
    'Résume mes factures',
  ];

  send(q: string) {
    q = q.trim();
    if (!q || this.loading()) return;
    this.msgs.update(m => [...m, { from: 'me', text: q }]);
    this.question = '';
    this.loading.set(true);
    this.svc.ask(q).subscribe({
      next: a => {
        this.loading.set(false);
        this.msgs.update(m => [...m, { from: 'ai', text: a.answer, mode: a.mode, sources: a.sources }]);
      },
      error: e => {
        this.loading.set(false);
        this.msgs.update(m => [...m, { from: 'ai', text: 'Erreur : ' + e.message }]);
      },
    });
  }
}
