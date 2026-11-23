// Link externo de uma atividade — roda SOMENTE no servidor.
// Quem pode ver a atividade gera um link (/c/<token>) para mandar a pessoas de fora do sistema. Quem abre o link,
// sem login, vê SÓ o conteúdo do cartão (título, descrição, subatividades, prazo), onde ele está (status, projeto
// ou setor, sprint) e a data de conclusão. Nada de comentários, responsáveis, anexos ou outros cartões.
// O token é guardado como hash (para achar) e cifrado (para mostrar o link de novo); desativar apaga o link.
import { createHash, randomBytes } from 'node:crypto';
import { Request, Response, Router, json } from 'express';
import { db, ddl, onDbReset, parseJson } from './db';
import { requireAuth } from './auth';
import { decryptKey, encryptKey } from './ai';
import { hit } from './limits';
import { ensureSchema, HttpError } from './schema';
import { visibleActivity, writer } from './writes';

let table: Promise<void> | null = null;
onDbReset(() => {
  table = null;
});
export function ensureTable() {
  table ??= ddl(
    `create schema if not exists lexagile;
     create table if not exists lexagile.atividade_link (
       "atividadeId" text primary key references public."Atividade"(id) on delete cascade,
       "tokenHash" text not null unique,
       "tokenCifrado" text not null,
       "criadoPor" text not null,
       "criadoEm" timestamptz not null default now()
     )`,
  )
    .then(() => undefined)
    .catch((error) => {
      table = null;
      throw error;
    });
  return table;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const TOKEN = /^[A-Za-z0-9_-]{20,60}$/;

// Onde o cartão está, em palavras de quem é de fora
const STATUS: Record<string, string> = {
  RASCUNHO: 'No backlog',
  PRONTO: 'Pronta para começar',
  EM_EXECUCAO: 'Em andamento',
  EM_REVISAO: 'Em revisão',
  CONCLUIDO: 'Concluída',
};

function handle(fn: (req: Request, res: Response) => Promise<void>) {
  return async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (error instanceof HttpError) return void res.status(error.status).json({ error: error.message });
      console.error('[link-externo]', req.method, req.path, (error as Error).message);
      res.status(500).json({ error: 'Não foi possível concluir agora. Tente de novo.' });
    }
  };
}

// Quem está logado: ver, criar e desativar o link de uma atividade que ele vê
export function shareLinksRouter() {
  const router = Router();
  router.use('/atividades/:id/link', requireAuth, json({ limit: '10kb' }));

  const withActivity = async (req: Request) => {
    const id = String(req.params['id']);
    const client = await db().connect();
    try {
      return { id, tenantId: await visibleActivity(client, req.session!, id) };
    } finally {
      client.release();
    }
  };

  router.get(
    '/atividades/:id/link',
    handle(async (req, res) => {
      const { id } = await withActivity(req);
      await ensureTable();
      const { rows } = await db().query<{ tokenCifrado: string; criadoEm: string }>(
        `select "tokenCifrado", "criadoEm" from lexagile.atividade_link where "atividadeId" = $1`,
        [id],
      );
      res.json(rows[0] ? { token: decryptKey(rows[0].tokenCifrado), criadoEm: rows[0].criadoEm } : null);
    }),
  );

  // Cria (ou devolve o que já existe): o mesmo link continua valendo até alguém desativar
  router.post(
    '/atividades/:id/link',
    handle(async (req, res) => {
      const { id, tenantId } = await withActivity(req);
      writer(req.session!, tenantId); // Observador só consulta
      await ensureTable();
      const { rows } = await db().query<{ tokenCifrado: string; criadoEm: string }>(`select "tokenCifrado", "criadoEm" from lexagile.atividade_link where "atividadeId" = $1`, [id]);
      if (rows[0]) return void res.json({ token: decryptKey(rows[0].tokenCifrado), criadoEm: rows[0].criadoEm });
      const token = randomBytes(24).toString('base64url');
      const { rows: created } = await db().query<{ criadoEm: string }>(
        `insert into lexagile.atividade_link ("atividadeId", "tokenHash", "tokenCifrado", "criadoPor") values ($1, $2, $3, $4)
         on conflict ("atividadeId") do nothing returning "criadoEm"`,
        [id, hashToken(token), encryptKey(token), req.session!.email],
      );
      if (!created[0]) {
        // outra pessoa criou ao mesmo tempo: devolve o dela
        const { rows: again } = await db().query<{ tokenCifrado: string; criadoEm: string }>(`select "tokenCifrado", "criadoEm" from lexagile.atividade_link where "atividadeId" = $1`, [id]);
        return void res.json({ token: decryptKey(again[0].tokenCifrado), criadoEm: again[0].criadoEm });
      }
      console.log(`[link-externo] ${req.session!.email} criou o link da atividade ${id}`);
      res.json({ token, criadoEm: created[0].criadoEm });
    }),
  );

  router.delete(
    '/atividades/:id/link',
    handle(async (req, res) => {
      const { id, tenantId } = await withActivity(req);
      writer(req.session!, tenantId);
      await ensureTable();
      await db().query(`delete from lexagile.atividade_link where "atividadeId" = $1`, [id]);
      console.log(`[link-externo] ${req.session!.email} desativou o link da atividade ${id}`);
      res.json({ ok: true });
    }),
  );

  return router;
}

// Sem login: o cartão do link (só leitura, com limite de acessos por IP)
export function publicCardRouter() {
  const router = Router();
  router.get(
    '/cartao/:token',
    handle(async (req, res) => {
      res.set('Cache-Control', 'no-store');
      res.set('X-Robots-Tag', 'noindex');
      if ((await hit(`link-externo:${req.ip ?? ''}`, 60)) > 60) return void res.status(429).json({ error: 'Muitos acessos seguidos. Espere um minuto.' });
      const token = String(req.params['token']);
      const notFound = () => res.status(404).json({ error: 'Este link não existe mais ou foi desativado.' });
      if (!TOKEN.test(token)) return void notFound();
      await ensureTable();
      const installed = await ensureSchema();
      const { rows } = await db().query(
        `select a.numero, a.titulo, a.descricao, a.status, a.tags, to_char(a.prazo, 'YYYY-MM-DD') as prazo,
                a."bloqueioMotivo" is not null as bloqueada, a."arquivadoEm" is not null as arquivada,
                p.nome as projeto, sp.nome as sprint, t.nome as empresa,
                ${installed ? `(select s.nome from lexagile.atividade_setor g join "Setor" s on s.id = g."setorId" where g."atividadeId" = a.id)` : 'null'} as setor,
                coalesce((select max(tr.em) from "Transicao" tr where tr."atividadeId" = a.id and tr.para = 'CONCLUIDO'),
                         case when a.status = 'CONCLUIDO' then a."atualizadoEm" end) as "concluidoEm",
                coalesce((select json_agg(json_build_object('titulo', st.titulo, 'feito', st.feito) order by st.ordem)
                            from "Subtarefa" st where st."atividadeId" = a.id), '[]') as subtarefas
           from lexagile.atividade_link l
           join "Atividade" a on a.id = l."atividadeId"
           join "Tenant" t on t.id = a."tenantId" and t.ativo
           left join "Projeto" p on p.id = a."projetoId"
           left join "Sprint" sp on sp.id = a."sprintId"
          where l."tokenHash" = $1`,
        [hashToken(token)],
      );
      const a = rows[0];
      if (!a) return void notFound();
      const status = a.arquivada ? 'Arquivada' : a.bloqueada && a.status !== 'CONCLUIDO' ? 'Bloqueada' : (STATUS[a.status] ?? 'Em andamento');
      res.json({
        numero: a.numero,
        titulo: a.titulo,
        descricao: a.descricao,
        status,
        concluida: a.status === 'CONCLUIDO',
        concluidoEm: a.status === 'CONCLUIDO' ? a.concluidoEm : null,
        prazo: a.prazo,
        local: a.projeto ? `Projeto ${a.projeto}` : a.setor ? `Setor ${a.setor}` : 'Atividades gerais',
        sprint: a.sprint,
        empresa: a.empresa,
        tags: parseJson<string[]>(a.tags, []),
        subtarefas: a.subtarefas,
      });
    }),
  );
  return router;
}
