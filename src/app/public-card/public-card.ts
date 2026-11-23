import { Component, signal } from '@angular/core';
import { api } from '../api/http';

interface PublicCardData {
  numero: number | null;
  titulo: string;
  descricao: string;
  status: string;
  concluida: boolean;
  concluidoEm: string | null;
  prazo: string | null;
  local: string;
  sprint: string | null;
  empresa: string;
  tags: string[];
  subtarefas: { titulo: string; feito: boolean }[];
}

const longDate = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

// /c/<token>: o cartão compartilhado por link, aberto por quem não usa o sistema (sem login, só leitura)
@Component({
  selector: 'app-public-card',
  host: { class: 'public-card' },
  template: `
    <header class="public-card__brand">
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 1Q13 12 24 12Q13 12 13 23Q13 12 2 12Q13 12 13 1Z" /><path d="M25 18Q25 24 31 24Q25 24 25 30Q25 24 19 24Q25 24 25 18Z" /></svg>
      LexÁgile
    </header>
    @if (card(); as c) {
      <article class="public-card__card">
        <p class="public-card__meta">{{ c.empresa }} · {{ c.local }}{{ c.sprint ? ' · ' + c.sprint : '' }}</p>
        <h1 class="public-card__title">
          @if (c.numero) {
            <span class="public-card__number">#{{ c.numero }}</span>
          }
          {{ c.titulo }}
        </h1>

        <div class="public-card__status" [class.is-done]="c.concluida">
          <span class="public-card__dot" aria-hidden="true"></span>
          <div>
            <strong>{{ c.status }}</strong>
            @if (c.concluidoEm) {
              <span>Concluída em {{ longDate(c.concluidoEm) }}</span>
            } @else if (c.prazo) {
              <span>Prazo: {{ longDate(c.prazo) }}</span>
            }
          </div>
        </div>

        @if (c.descricao.trim()) {
          <section>
            <h2 class="public-card__label">Descrição</h2>
            <p class="public-card__text">{{ c.descricao }}</p>
          </section>
        }
        @if (c.subtarefas.length) {
          <section>
            <h2 class="public-card__label">Subatividades ({{ doneCount(c) }} de {{ c.subtarefas.length }})</h2>
            <ul class="public-card__checklist">
              @for (st of c.subtarefas; track $index) {
                <li [class.is-done]="st.feito"><span aria-hidden="true">{{ st.feito ? '✓' : '○' }}</span> {{ st.titulo }}</li>
              }
            </ul>
          </section>
        }
        @if (c.tags.length) {
          <p class="public-card__tags">
            @for (tag of c.tags; track tag) {
              <span>{{ tag }}</span>
            }
          </p>
        }
      </article>
      <p class="public-card__foot">Visualização somente leitura, compartilhada por link.</p>
    } @else if (error()) {
      <article class="public-card__card public-card__card--empty">
        <h1 class="public-card__title">Link indisponível</h1>
        <p class="public-card__text">{{ error() }}</p>
      </article>
    } @else {
      <p class="public-card__foot">Carregando…</p>
    }
  `,
})
export class PublicCard {
  protected readonly card = signal<PublicCardData | null>(null);
  protected readonly error = signal('');
  protected readonly longDate = longDate;

  constructor() {
    if (typeof location === 'undefined') return; // no servidor (SSR) não busca: a página carrega no navegador
    const token = location.pathname.split('/')[2] ?? '';
    api<PublicCardData>(`/publico/cartao/${encodeURIComponent(token)}`)
      .then((c) => this.card.set(c))
      .catch((e) => this.error.set((e as Error).message));
  }

  protected doneCount(c: PublicCardData) {
    return c.subtarefas.filter((s) => s.feito).length;
  }
}
