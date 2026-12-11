# Blog de notícias de Pokémon TCG

Plataforma do blog (nome provisório **Nocaute TCG**, trocável no painel), feita para duas coisas: **leitura excepcional** e **ser encontrado** por buscadores e assistentes de IA.

```
apps/cms   Painel editorial + API (Payload CMS 3, Next.js, Postgres)
apps/web   Site público (Astro, HTML estático, ~2 KB de JavaScript)
docs/      API dos agentes e exemplo de rascunho
rascunhos/ Pasta para importar .md sem API
```

## Como funciona

```
Agentes de IA ──POST /api/import──▶ Painel (Payload) ──build hook──▶ Netlify gera o site estático
                                     rascunho → revisão → aprovado → agendado → publicado
```

- **Fluxo editorial**: agentes só criam rascunhos *Em revisão*. Só administradores aprovam e publicam. Com status *Aprovado* + "Publicar em" (horário de Brasília), o post entra na fila e publica sozinho (verificação a cada 5 min).
- **Formatos fixos**: ao criar um post e escolher o formato (Lançamento com preço BR, Resultado de torneio, Relatório de meta, Carta em alta, Vazamento do Japão, Guia evergreen), o corpo já vem com a estrutura.
- **Blocos**: Tabela de preços (com data da pesquisa, menor preço destacado), Onde comprar (discreta, com divulgação de afiliado automática), Veredito, Top 8, Decklist, Destaque/Rumor, YouTube (carrega só ao clicar).
- **Afiliados num lugar só**: tag da Amazon aplicada automaticamente; links cadastrados viram `/ir/nome` — trocar o destino no painel atualiza todos os posts.
- **Redes sociais (grátis, pelo Buffer)**: ao publicar, o post vai sozinho para X, Threads e Instagram, com textos por rede editáveis e capa vertical 4:5. Veja [docs/REDES-SOCIAIS.md](docs/REDES-SOCIAIS.md).
- **Identidade por configuração**: nome, slogan, logo, cores, redes, Analytics, Search Console em *Configurações → Identidade do site*.

### Ser encontrado (SEO + IA)

- HTML estático e semântico; nada depende de JavaScript para ler.
- Schema.org: NewsArticle/Article, NewsMediaOrganization, WebSite, BreadcrumbList, FAQPage, Person (autor), CollectionPage.
- `robots.txt` liberando explicitamente GPTBot, ClaudeBot, PerplexityBot, Google-Extended e outros.
- `llms.txt`, `llms-full.txt` e versão `.md` de cada post (`/editoria/slug.md`).
- `sitemap-index.xml` com datas reais, `sitemap-news.xml` (Google Notícias), RSS geral e por editoria com texto completo.
- Open Graph/Twitter por post (imagem 1200×630 gerada no upload), canonical, datas de publicação e atualização, páginas de autor e política editorial (E-E-A-T).
- Busca interna estática (Pagefind), modo escuro sem "piscar", transições suaves entre páginas sem JS.

## Rodar localmente

Requisitos: Node 22.23+, pnpm 10, Postgres 16 (ou Docker).

```bash
pnpm install
cp apps/cms/.env.example apps/cms/.env       # ajuste DATABASE_URL e PAYLOAD_SECRET
cp apps/web/.env.example apps/web/.env
SEED_ADMIN_EMAIL=voce@email.com SEED_ADMIN_PASSWORD=uma-senha pnpm seed
pnpm dev:cms          # painel em http://localhost:3001/admin
pnpm build:web && pnpm --filter web preview   # site em http://localhost:4321
```

O seed cria as 5 editorias, lojas, páginas institucionais e os dois posts de exemplo do brief (revise os dados antes de ir ao ar).

## Colocar no ar (Supabase + Netlify)

1. **Supabase** — crie um projeto (região São Paulo).
   - *Database → Connect → Transaction pooler*: copie a URL → `DATABASE_URL`.
   - *Storage*: crie o bucket público `media`. Em *Storage → S3 Connection* gere as chaves → `S3_BUCKET=media`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL=https://<ref>.supabase.co/storage/v1/object/public/media`.
2. **Netlify — painel**: novo site a partir deste repositório, *Base directory* `apps/cms`. Variáveis: as do `apps/cms/.env.example` (`PAYLOAD_SECRET`, `CRON_SECRET` com `openssl rand -hex 32`; `CMS_PUBLIC_URL` = URL deste site). O build roda as migrações sozinho.
3. **Netlify — site público**: segundo site do mesmo repositório, *Base directory* `apps/web`, variável `CMS_URL` = URL do painel. Crie um *Build hook* e cole a URL em `WEB_BUILD_HOOK_URL` no site do painel.
4. Rode o seed apontando para o banco de produção (uma vez) e troque a senha do admin.
5. Domínios: `seudominio.com.br` → site público; `painel.seudominio.com.br` → painel. Atualize "URL pública do site" em *Identidade do site*.
6. Search Console: cole o token em *Identidade do site → Integrações*, depois envie `sitemap-index.xml` e `sitemap-news.xml`.

Toda publicação, despublicação ou mudança de identidade/afiliados dispara um novo build (≈1 min).
