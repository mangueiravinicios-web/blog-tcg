# API de importação para os agentes de IA

Os agentes **nunca publicam**: todo post importado entra como rascunho no status **Em revisão**, com origem "Agente de IA". Só um administrador aprova e publica (ou agenda).

## Autenticação

1. No painel, crie uma pessoa em **Configurações → Pessoas e agentes** com o papel **Agente de IA** e desmarque "Exibir como autor".
2. Marque **Habilitar chave de API**, gere a chave e salve.
3. Envie em toda chamada: `Authorization: users API-Key <chave>`

## Endpoint

`POST {CMS}/api/import`

Aceita três formatos de corpo:

| Content-Type | Corpo |
|---|---|
| `application/json` | Um post (objeto), uma lista, ou `{ "posts": [...] }` (até 25) |
| `text/markdown` | Um arquivo `.md` com frontmatter YAML (veja `exemplo-rascunho.md`) |
| `application/json` | `{ "posts": [{ "file": "<conteúdo de um .md>" }] }` |

Resposta `201` (tudo certo) ou `207` (parte falhou):

```json
{ "ok": true, "results": [{ "ok": true, "id": 12, "slug": "…", "status": "created", "adminUrl": "https://painel…/admin/collections/posts/12" }] }
```

`status: "duplicate"` significa que a pauta já tinha sido importada (mesmo `externalId`) — nada é criado de novo.

## Campos

| Campo | Obrigatório | Descrição |
|---|---|---|
| `title` | sim | Título forte (até 120 caracteres) |
| `dek` | sim | Linha fina com a **resposta direta** (até 320) |
| `category` | sim | Editoria: `lancamentos`, `competitivo`, `mercado-e-colecionismo`, `guias`, `games` (ou o nome) |
| `markdown` | sim* | Corpo em Markdown (`##` para intertítulos). *Ou `content` em JSON do Lexical |
| `format` | não | `lancamento`, `torneio`, `meta`, `em-alta`, `vazamento`, `guia`, `noticia` |
| `externalId` | não | ID estável da pauta (ex.: hash da URL de origem). Se omitido, é gerado de título + 1ª fonte |
| `tags` | não | `["Mega Greninja ex", {"name": "Dragapult ex", "kind": "deck"}]` — criadas se não existirem. `kind`: colecao, deck, pokemon, produto, evento, outro |
| `sources` | não* | `[{ "name": "PokéBeach", "url": "…", "language": "en" }]` — *toda notícia deve ter |
| `isRumor` | não | `true` para vazamento/rumor (exibe o selo) |
| `evergreen` | não | `true` para guias permanentes |
| `faq` | não | `[{ "question": "…", "answer": "…" }]` — vira FAQPage |
| `dataAsOf` | não | Data de referência dos dados (ISO) |
| `scheduledFor` | não | Sugestão de horário (ISO). Só vale depois que o dono aprova |
| `agentNotes` | não | Recado para o revisor (o que conferir) |
| `heroImage` | não | `{ "url": "…", "alt": "…", "credit": "Divulgação/The Pokémon Company" }` — baixada e otimizada. Aceita uma lista em ordem de preferência: vale a primeira que baixar. Se nenhuma servir, o aviso vai para as notas do revisor |
| `heroImageUrl` | não | Atalho: link direto da imagem (JPG, PNG ou WebP, até 5 MB). Opcionais: `heroImageAlt`, `heroImageCredit`, `heroImageCreditUrl`. Se o download falhar, o rascunho entra sem capa e o aviso vai para as notas do revisor |
| `priceTable` | não | `{ "product": "…", "surveyDate": "2026-12-11", "footnote": "…", "offers": [{ "store": "MYP Cards", "price": 109, "note": "no Pix", "availability": "em-estoque", "url": "…" }] }` |
| `whereToBuy` | não | `{ "items": [{ "store": "Amazon", "price": 119.9, "url": "…" }] }` |
| `verdict` | não | `[{ "audience": "Jogador", "rating": "vale", "text": "…" }]` — rating: `vale`, `depende`, `nao-vale`, `abusivo` |
| `topCut` | não | `{ "title": "Top 8", "sourceUrl": "…", "rows": [{ "placement": "1º", "player": "…", "country": "BR", "deck": "…" }] }` |

Lojas citadas por nome são criadas automaticamente se ainda não existirem.

### Onde os blocos aparecem

Escreva uma linha sozinha com `{{priceTable}}`, `{{verdict}}`, `{{topCut}}` ou `{{whereToBuy}}` no ponto do markdown onde o bloco deve entrar. Sem marcador, o bloco vai para o fim do texto (a caixa "onde comprar" sempre por último).

## Exemplo com curl

```bash
curl -X POST https://painel.seudominio.com.br/api/import \
  -H "Authorization: users API-Key $CHAVE" \
  -H "Content-Type: text/markdown" \
  --data-binary @rascunho.md
```

## Importar arquivos sem API

Coloque os `.md` em `rascunhos/` e rode `pnpm import ../../rascunhos` (a partir da raiz: `pnpm import`). Os importados vão para `rascunhos/importados/`.

## Agentes automáticos (GitHub Actions)

O pacote `apps/agents` faz a coleta sozinho, em `.github/workflows/agentes.yml`:

| Horário (Brasília) | Tarefa | O que faz |
|---|---|---|
| 07:10, seg–sáb | `japan` | Revelações japonesas (1 rascunho por rodada) |
| 08:40, 11:40, 16:40, seg–sex | `news` | Notícias (até 2 rascunhos por rodada) |

Cada rodada: lê os feeds de `apps/agents/src/sources.ts` → descarta o que já foi importado (`/api/import/check`) → triagem com Claude Haiku (relevância, editoria, formato, rumor, notícias repetidas) → apuração da matéria original (+ até 2 fontes da mesma notícia) → texto original com Claude Sonnet seguindo a linha editorial → `POST /api/import`. O resumo da rodada aparece na aba **Actions** do GitHub.

Regras embutidas: nunca inventar preço, data ou número; sem preço em reais, o agente pede a pesquisa em "Notas do agente"; imagem de destaque só de domínio oficial (pokemon.com, pokemon-card.com, copag.com.br), com crédito.

Modo pago (opcional). Configurar: em *Settings → Secrets and variables → Actions* do repositório, crie os segredos `ANTHROPIC_API_KEY` e `CMS_AGENT_API_KEY` e a variável `CMS_URL`. Para testar sem enviar: *Actions → Agentes de pauta → Run workflow* com "Simular" marcado, ou `job = check-sources` para ver quais fontes respondem.

Custo estimado da API: triagem ~US$ 0,01 por rodada; cada rascunho ~US$ 0,05–0,10. Com ~10 rascunhos por dia útil, algo como US$ 15–25 por mês.


## Textos para as redes (opcional)

`social: { x, threads, instagram, mode }` — `mode` é `agora` (padrão) ou `fila`. Se faltar, o painel gera ao aprovar. Detalhes em [REDES-SOCIAIS.md](REDES-SOCIAIS.md).

## Imagem de destaque automática

Se o rascunho não trouxer `heroImage`, o painel procura sozinho uma foto do produto: primeiro em `imagePage` (opcional), depois nas `sources` e nos links de preço e "onde comprar". Páginas oficiais (pokemon.com, tcg.pokemon.com, pokemoncenter.com, pokemon-card.com, copag.com.br) vêm antes das lojas. A imagem precisa ter pelo menos 600 px de largura; logos e páginas de busca são ignorados. O crédito fica como "Divulgação/<site>" com link para a página.
A busca roda de novo quando o post é aprovado sem imagem. Se nada servir, o post usa a capa automática.

Dica para os agentes: sempre que existir, ponha a página oficial do produto em `sources` ou em `imagePage`.

## Reenvio atualiza o rascunho

Mandar de novo o mesmo post (mesmo `externalId`, ou no `/colar` e na Caixa do Duet a mesma pauta) **atualiza** o rascunho existente — texto e capa — em vez de criar outro. Só vale enquanto o post está em "Rascunho" ou "Em revisão": depois de aprovado ou publicado, o reenvio não muda nada e a resposta traz um aviso. Sem link de imagem novo, a capa anterior é mantida.
