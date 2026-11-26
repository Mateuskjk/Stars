// Subatividades (checkbox) e comentários: gravam no banco e voltam ao recarregar; mexer no cartão não apaga nada.
import { IDS, TestEnv, startTestEnv } from './testing/test-db';

let env: TestEnv;
beforeAll(async () => {
  env = await startTestEnv();
}, 60_000);
afterAll(async () => env?.close());

const id = IDS.atividadeDoAtendente;
const patch = (body: object) => env.call('atendenteA', 'PATCH', `/api/data/atividades/${id}`, body);
const reload = async () => ((await env.call('atendenteA', 'GET', '/api/data/atividades')).data as any[]).find((a) => a.id === id);

describe('subatividades e comentários', () => {
  it('gravam e voltam ao recarregar', async () => {
    expect((await patch({ subtarefas: [{ titulo: 'Levantar dados', feito: true }, { titulo: 'Revisar', feito: false }] })).status).toBe(200);
    expect((await patch({ comentario: 'Primeiro comentário' })).status).toBe(200);
    const a = await reload();
    expect(a.subtarefas.map((s: any) => [s.titulo, s.feito])).toEqual([
      ['Levantar dados', true],
      ['Revisar', false],
    ]);
    expect(a.comentarios.map((c: any) => c.texto)).toEqual(['Primeiro comentário']);
  });

  it('mudar status, coluna ou outros campos não apaga as subatividades nem os comentários', async () => {
    expect((await patch({ status: 'EM_EXECUCAO', colunaSprint: 'doing', titulo: 'Do atendente (editado)' })).status).toBe(200);
    const a = await reload();
    expect(a.subtarefas).toHaveLength(2);
    expect(a.comentarios).toHaveLength(1);
  });
});
