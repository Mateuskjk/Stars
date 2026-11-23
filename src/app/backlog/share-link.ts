import { Component, effect, input, signal } from '@angular/core';
import { api } from '../api/http';

interface LinkInfo {
  token: string;
  criadoEm: string;
}

// "Compartilhar por link": um link para pessoas de fora do sistema verem o cartão (só leitura).
// Quem abre vê o conteúdo, o status, onde ele está e a data de conclusão — nada de comentários ou responsáveis.
@Component({
  selector: 'app-share-link',
  host: { class: 'share-link' },
  template: `
    @if (!activityId()) {
      <span class="modal__hint">Salve a atividade para criar um link externo.</span>
    } @else if (loading()) {
      <span class="modal__hint">Carregando…</span>
    } @else if (url(); as link) {
      <div class="share-link__row">
        <input class="modal__input share-link__url" [value]="link" readonly aria-label="Link externo do cartão" (focus)="$any($event.target).select()" />
        <button class="share-link__button" type="button" (click)="copy(link)">{{ copied() ? 'Copiado ✓' : 'Copiar' }}</button>
        <a class="share-link__button" [href]="link" target="_blank" rel="noopener">Abrir</a>
        <button class="share-link__button share-link__button--danger" type="button" (click)="remove()">Desativar</button>
      </div>
      <span class="modal__hint">Quem tiver o link vê só o conteúdo do cartão, o status e a data de conclusão. Desativar faz o link parar de funcionar.</span>
    } @else {
      <button class="share-link__create" type="button" (click)="create()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></svg>
        Criar link para quem não usa o sistema
      </button>
    }
    @if (error()) {
      <span class="planning__error" role="alert">{{ error() }}</span>
    }
  `,
})
export class ShareLink {
  // Id da atividade no banco (null: ainda não salva)
  readonly activityId = input<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly url = signal<string | null>(null);
  protected readonly copied = signal(false);
  protected readonly error = signal('');

  constructor() {
    effect(() => {
      const id = this.activityId();
      this.url.set(null);
      this.error.set('');
      if (!id) return;
      this.loading.set(true);
      api<LinkInfo | null>(`/data/atividades/${id}/link`)
        .then((info) => this.url.set(info ? this.toUrl(info.token) : null))
        .catch(() => this.url.set(null))
        .finally(() => this.loading.set(false));
    });
  }

  private toUrl(token: string) {
    return `${location.origin}/c/${token}`;
  }

  protected async create() {
    this.error.set('');
    try {
      const info = await api<LinkInfo>(`/data/atividades/${this.activityId()}/link`, { method: 'POST', body: '{}' });
      this.url.set(this.toUrl(info.token));
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  protected async remove() {
    if (!confirm('Desativar o link? Quem tiver o link não vai conseguir mais abrir o cartão.')) return;
    try {
      await api(`/data/atividades/${this.activityId()}/link`, { method: 'DELETE' });
      this.url.set(null);
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  protected async copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.error.set('Não deu para copiar: selecione o link e copie com Ctrl+C.');
    }
  }
}
