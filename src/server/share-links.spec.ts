// Link externo do cartão: quem vê a atividade cria; quem é de fora só vê o conteúdo, o status e a conclusão.
import { IDS, TestEnv, startTestEnv } from './testing/test-db';

let env: TestEnv;
beforeAll(async () => {
  env = await startTestEnv();
}, 60_000);
afterAll(async () => env?.close());

const link = (who: Parameters<TestEnv['call']>[0], method: string, id = IDS.atividadeDoAtendente) => env.call(who, method, `/api/data/atividades/${id}/link`);
const card = (token: string) => env.call(null, 'GET', `/api/publico/cartao/${token}`);

describe('link externo do cartão', () => {
  it('quem vê a atividade cria o link; o mesmo link volta nas próximas vezes', async () => {
    expect((await link('atendenteA', 'GET')).data).toBeNull();
    const created = await link('atendenteA', 'POST');
    expect(created.status).toBe(200);
    expect(created.data.token).toMatch(/^[A-Za-z0-9_-]{30,}$/);
    expect((await link('donoA', 'POST')).data.token).toBe(created.data.token);
    expect((await link('atendenteA', 'GET')).data.token).toBe(created.data.token);
  });

  it('de fora (sem login) vê só o conteúdo do cartão e onde ele está', async () => {
    const { token } = (await link('atendenteA', 'GET')).data;
    const r = await card(token);
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ titulo: 'Do atendente', status: 'No backlog', concluida: false, concluidoEm: null, empresa: 'Empresa A' });
    // nada de dados internos
    for (const field of ['responsavel', 'responsavelId', 'comentarios', 'compartilhadoCom', 'tenantId', 'id']) expect(r.data).not.toHaveProperty(field);
  });

  it('quando entra em Concluído, mostra a data de conclusão', async () => {
    const { token } = (await link('atendenteA', 'GET')).data;
    expect((await env.call('atendenteA', 'PATCH', `/api/data/atividades/${IDS.atividadeDoAtendente}`, { status: 'CONCLUIDO' })).status).toBe(200);
    const r = await card(token);
    expect(r.data).toMatchObject({ status: 'Concluída', concluida: true });
    expect(new Date(r.data.concluidoEm).getTime()).toBeGreaterThan(Date.now() - 60_000);
  });

  it('outra empresa não cria link; desativar derruba o link; token inventado não acha nada', async () => {
    expect((await link('donoB', 'POST')).status).toBe(404);
    const { token } = (await link('atendenteA', 'GET')).data;
    expect((await link('atendenteA', 'DELETE')).status).toBe(200);
    expect((await card(token)).status).toBe(404);
    expect((await card('nao-existe-este-token-de-jeito-nenhum')).status).toBe(404);
    expect((await card('<script>')).status).toBe(404);
  });
});
