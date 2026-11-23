import { TestBed } from '@angular/core/testing';
import { PublicCard } from './public-card';

const card = {
  numero: 42,
  titulo: 'Relatório para o cliente',
  descricao: 'Montar e enviar o relatório mensal.',
  status: 'Concluída',
  concluida: true,
  concluidoEm: '2026-11-20T15:30:00.000Z',
  prazo: '2026-11-21',
  local: 'Projeto Portal',
  sprint: 'Sprint 33',
  empresa: 'RA Tecnologia',
  tags: ['cliente'],
  subtarefas: [
    { titulo: 'Levantar números', feito: true },
    { titulo: 'Revisar texto', feito: false },
  ],
};

describe('PublicCard (link externo)', () => {
  it('mostra o conteúdo, o status, onde está e a data de conclusão', async () => {
    window.history.pushState({}, '', '/c/abcdefghijklmnopqrstuvwxyz012345');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(card)));
    const fixture = TestBed.createComponent(PublicCard);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(fetchMock.mock.calls[0][0]).toBe('/api/publico/cartao/abcdefghijklmnopqrstuvwxyz012345');
    expect(el.querySelector('.public-card__title')!.textContent).toContain('Relatório para o cliente');
    expect(el.querySelector('.public-card__status')!.textContent).toContain('Concluída');
    expect(el.querySelector('.public-card__status')!.textContent).toContain('Concluída em 20 de novembro de 2026');
    expect(el.textContent).toContain('Projeto Portal');
    expect(el.textContent).toContain('Subatividades (1 de 2)');
    window.history.pushState({}, '', '/');
  });

  it('link desativado: avisa que não está disponível', async () => {
    window.history.pushState({}, '', '/c/token-que-nao-existe-mais-aqui');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: 'Este link não existe mais ou foi desativado.' }), { status: 404 }));
    const fixture = TestBed.createComponent(PublicCard);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Este link não existe mais ou foi desativado.');
    window.history.pushState({}, '', '/');
  });
});
