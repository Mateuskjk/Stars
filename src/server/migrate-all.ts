// Cria ou atualiza TODAS as tabelas do schema lexagile, de uma vez. Precisa do usuário DONO do banco (postgres):
// o usuário do app em produção (lexagile_app) não tem permissão de DDL. Rodado por "npm run db:migrate" e pelos testes.
import { db, ddl } from './db';
import { ensureSessionTable } from './auth';
import { INSTALL_SQL, ensureSchema } from './schema';
import { ensureTable as ensureAi } from './ai';
import { ensureTable as ensureDailyAi } from './daily-ai';
import { ensureTable as ensureInvites } from './invites';
import { ensureTable as ensureShareLinks } from './share-links';
import { ensureTable as ensureAccount } from './account';
import { ensureTable as ensureDomains } from './domains';
import { ensureTable as ensureLimits } from './limits';
import { ensureTables as ensureOauth } from './mcp-oauth';
import { ensureTables as ensurePublicApi } from './public-api';

// Tabelas que o app espera encontrar
const EXPECTED = [
  'sessao', 'limite', 'dominio', 'ia_config', 'api_token',
  'oauth_cliente', 'oauth_codigo', 'oauth_token', 'conta', 'ia_analise_diaria', 'convite', 'atividade_link', 'empresa_config', 'setor_membro', 'atividade_setor', 'sprint_periodo',
];

export async function migrateAll() {
  await ddl(`create schema if not exists lexagile; ${INSTALL_SQL}`); // empresa_config, setor_membro, extra…
  await ensureSchema(); // deixa o schema marcado como pronto neste processo (as gravações não tentam DDL de novo)
  await ensureSessionTable();
  await ensureLimits();
  await ensureDomains();
  await ensureAi();
  await ensureDailyAi();
  await ensureInvites();
  await ensureShareLinks();
  await ensureAccount();
  await ensurePublicApi();
  await ensureOauth();
  const { rows } = await db().query<{ t: string }>(`select relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'lexagile'`);
  const have = new Set(rows.map((r) => r.t));
  return { missing: EXPECTED.filter((t) => !have.has(t)) };
}

// Se o papel restrito do app existe, garante que ele acessa as tabelas novas do schema lexagile
export async function grantAppRole() {
  const { rows } = await db().query(`select 1 from pg_roles where rolname = 'lexagile_app'`);
  if (!rows.length) return false;
  await db().query(`grant usage on schema lexagile to lexagile_app;
    grant select, insert, update, delete on all tables in schema lexagile to lexagile_app;
    grant usage, select on all sequences in schema lexagile to lexagile_app;
    -- Anotações (tela Notas): cada um lê, edita e apaga as suas; o Admin direciona para o perfil certo (troca o autor)
    grant select, update, delete on "Anotacao" to lexagile_app;
    drop policy if exists lexagile_app_acesso on "Anotacao";
    create policy lexagile_app_acesso on "Anotacao" for all to lexagile_app using (true) with check (true);
    -- Anexos das atividades (o arquivo fica no banco): ver/baixar, anexar e remover
    grant select, insert, delete on "Anexo" to lexagile_app;
    drop policy if exists lexagile_app_acesso on "Anexo";
    create policy lexagile_app_acesso on "Anexo" for all to lexagile_app using (true) with check (true);`);
  return true;
}
