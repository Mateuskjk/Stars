import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Página de cada projeto: o id só existe no navegador (projetos ficam em memória), então não dá para pré-gerar
  { path: 'projetos/:id', renderMode: RenderMode.Client },
  { path: 'empresas/:id', renderMode: RenderMode.Client },
  { path: 'empresas/:id/setores/:sectorId', renderMode: RenderMode.Client },
  { path: 'c/:token', renderMode: RenderMode.Client }, // link externo de um cartão (o token só existe no navegador)
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
