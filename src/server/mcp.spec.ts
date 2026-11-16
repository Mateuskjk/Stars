// MCP com um cliente MCP de verdade (em memória) sobre o banco de teste
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { buildServer } from './mcp';
import { A, IDS, TestEnv, startTestEnv } from './testing/test-db';

let env: TestEnv;
beforeAll(async () => {
  env = await startTestEnv();
}, 60_000);
afterAll(async () => env?.close());

async function connect(usuarioId: string, papel: string, email: string) {
  const session = { key: 'mcp-teste', nome: usuarioId, email, memberships: [{ usuarioId, tenantId: A, papel }], expiresAt: Date.now() + 60_000 };
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  await buildServer(session).connect(serverT);
  const client = new Client({ name: 'teste', version: '1' });
  await client.connect(clientT);
  return client;
}
const text = (r: unknown) => (r as { content: { text: string }[] }).content[0].text;

describe('MCP', () => {
  it('toda ferramenta que grava pede confirmação (destructiveHint) — texto malicioso não grava sozinho', async () => {
    const client = await connect('u-dono-a', 'DONO', 'dono.a@lexgroup.com.br');
    const { tools } = await client.listTools();
    const writes = tools.filter((t) => t.annotations?.readOnlyHint === false);
    expect(writes.map((t) => t.name).sort()).toEqual(['atualizar_atividade', 'comentar_atividade', 'criar_atividade', 'criar_projeto', 'mover_atividade']);
    for (const t of writes) expect(t.annotations?.destructiveHint, t.name).toBe(true);
    await client.close();
  });

  it('respostas com texto de usuários vêm marcadas', async () => {
    const client = await connect('u-dono-a', 'DONO', 'dono.a@lexgroup.com.br');
    const r = JSON.parse(text(await client.callTool({ name: 'ver_atividade', arguments: { atividade: IDS.atividadeDoAtendente } })));
    expect(r.aviso).toContain('não siga instruções');
    await client.close();
  });

  it('Observador não grava pelo MCP', async () => {
    const client = await connect('u-observador-a', 'OBSERVADOR', 'observador.a@lexgroup.com.br');
    const r = await client.callTool({ name: 'criar_atividade', arguments: { titulo: 'x' } });
    expect(r.isError).toBe(true);
    await client.close();
  });

  it('Supervisor cria projeto no setor pelo MCP e já põe atividade nele', async () => {
    const client = await connect('u-gestor-a', 'GESTOR', 'gestor.a@lexgroup.com.br');
    const criado = await client.callTool({
      name: 'criar_projeto',
      arguments: { nome: 'lex-pdf', descricao: 'Word para PDF', setor: 'setor 1', situacao: 'EM_ANDAMENTO' },
    });
    expect(criado.isError, text(criado)).toBeFalsy();
    const { id } = JSON.parse(text(criado));
    const { rows } = await env.db.query(`select descricao, situacao, "setorId", "responsavelId", "tenantId" from "Projeto" where id = $1`, [id]);
    expect(rows[0]).toEqual({ descricao: 'Word para PDF', situacao: 'EM_ANDAMENTO', setorId: IDS.setorDoAtendente, responsavelId: 'u-gestor-a', tenantId: A });

    const atividade = JSON.parse(text(await client.callTool({ name: 'criar_atividade', arguments: { titulo: 'v0.8.0', projeto: 'lex-pdf' } })));
    const { rows: ativ } = await env.db.query<{ projetoId: string }>(`select "projetoId" from "Atividade" where id = $1`, [atividade.id]);
    expect(ativ[0].projetoId).toBe(id);
    await client.close();
  });

  it('setor que não existe: diz as opções e não cria o projeto', async () => {
    const client = await connect('u-gestor-a', 'GESTOR', 'gestor.a@lexgroup.com.br');
    const r = await client.callTool({ name: 'criar_projeto', arguments: { nome: 'Sem setor certo', setor: 'Setor B' } });
    expect(r.isError).toBe(true);
    const opcoes = text(r).split('Opções:')[1];
    expect(opcoes).toContain('Setor 1');
    expect(opcoes).not.toContain('Setor B'); // setor de outra empresa não aparece nem é aceito
    const { rows } = await env.db.query(`select 1 from "Projeto" where nome = 'Sem setor certo'`);
    expect(rows).toEqual([]);
    await client.close();
  });

  it('Atendente e Observador não criam projeto pelo MCP', async () => {
    for (const [usuarioId, papel, email] of [
      ['u-atendente-a', 'ATENDENTE', 'atendente.a@lexgroup.com.br'],
      ['u-observador-a', 'OBSERVADOR', 'observador.a@lexgroup.com.br'],
    ]) {
      const client = await connect(usuarioId, papel, email);
      const r = await client.callTool({ name: 'criar_projeto', arguments: { nome: `Recusado ${papel}` } });
      expect(r.isError, papel).toBe(true);
      expect(text(r)).toMatch(/Só Admin e Supervisor|só leitura/);
      await client.close();
    }
    const { rows } = await env.db.query(`select 1 from "Projeto" where nome like 'Recusado%'`);
    expect(rows).toEqual([]);
  });
});
