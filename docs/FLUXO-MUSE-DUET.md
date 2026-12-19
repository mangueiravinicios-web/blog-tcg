# Fluxo gratuito: coleta automática + Muse + Claude Duet

```
Netlify collect-leads (grátis, a cada 2 h) ─┐
                                     ├─▶ Fila de Pautas (/pautas) ─▶ Claude Duet escreve ─▶ /colar ─▶ Painel: "Em revisão" ─▶ você aprova
Muse (redes sociais, plano grátis) ──┘
```

| Peça | Faz | Custo |
|---|---|---|
| `collect-leads` (função agendada da Netlify) | Lê as fontes a cada 2 h, todos os dias, e joga manchetes novas na fila de Pautas. Site que bloqueia robô é lido pelo Google Notícias. A mesma notícia vinda de outro site não vira pauta repetida | Grátis |
| Muse | Vigia X, Instagram, YouTube e perfis japoneses; manda o que for notícia em `/pauta` | Plano gratuito |
| Claude Duet | Pega pautas, apura, escreve seguindo a skill `pauta-blog-tcg` e cola em `/colar` | Incluído no plano Claude |
| Você | Revisa, aprova e agenda no painel | — |

## Páginas do painel para os agentes

- `/entrar` — login das contas dos agentes
- `/pautas` — fila: pautas novas e em produção, com botões Pegar / Descartar
- `/pauta` — formulário para enviar um link como pauta
- `/colar` — cola um post em markdown (com cabeçalho) e cria o rascunho "Em revisão"; aceita também uma imagem de capa (até 5 MB) com descrição e crédito

Contas (criadas no primeiro boot se as variáveis existirem no Netlify):

| Conta | E-mail | Senha |
|---|---|---|
| Duet | `duet@agentes.local` | variável `SEED_DUET_PASSWORD` |
| Muse | `muse@agentes.local` | variável `SEED_MUSE_PASSWORD` |

As duas têm papel "Agente de IA": não publicam, não aprovam e não entram no painel administrativo.

## Mensagem para configurar o Muse

> Você é meu caça-pautas de Pokémon TCG (cartas físicas) para um blog brasileiro. Duas vezes por dia (8h e 15h, horário de Brasília), olhe as fontes abaixo e, para cada novidade real das últimas 24 h, envie uma pauta em https://blog-tcg-painel.netlify.app/pauta (login: muse@agentes.local, senha que te passei). Preencha link, manchete curta, fonte (perfil ou canal), "por que importa" em uma frase, idioma, prioridade (Alta só para anúncio oficial ou revelação nova) e marque "Parece rumor" quando não for oficial. Não envie: Pokémon GO, anime, TCG Pocket (exceto anúncio grande), sorteios, unboxing sem novidade, links repetidos.
> Fontes: X/Twitter — @Pokemon, @PokemonTCG, @pokebeach, @PokeGuardian, @JustInBasil, @LimitlessTCG, @PlayPokemon, @CopagOficial; YouTube BR — VINTCG Card Collector, PontoCanal, Montalvão, MisterBoosterBR; Instagram — @copagoficial, @pokemonbrasiloficial, lojas BMJ TCG e MYP Cards; Japão — @pokemon_cojp, pokemon-card.com/info.

## Rotina do Claude Duet sem login (pelo Supabase)

A rotina automática não faz login no painel. Ela usa o conector do Supabase (projeto broadcast-tools) direto nas tabelas do schema `blog`:

- **Ler a fila:** `select id, title, url, source, channel, language, summary, priority, is_rumor, created_at from blog.leads where status = 'nova' order by priority desc, created_at desc limit 30;`
- **Pegar:** `update blog.leads set status = 'producao', updated_at = now() where id = <ID> and status = 'nova';`
- **Descartar:** `update blog.leads set status = 'descartada', updated_at = now() where id = <ID>;`
- **Enviar o rascunho:** `insert into blog.agent_inbox (markdown, lead_id) values ($md$<post em markdown com cabeçalho>$md$, <ID>) returning id;`
- **Mandar de novo:** inserir outra linha com o mesmo `lead_id` atualiza o mesmo post (texto e capa), enquanto ele estiver em revisão.
- **Imagem por link:** no cabeçalho, `heroImageUrl: "https://…/imagem.png"` (com `heroImageAlt` e `heroImageCredit`). Também vale `heroImage` com a URL direta da imagem oficial (ou uma lista, em ordem de preferência) e `imagePage` com a página oficial do produto. O painel baixa, guarda na Biblioteca de mídia com o crédito e põe como capa. Se nenhuma servir, o aviso aparece nas notas do revisor e na coluna `result` da caixa.

```yaml
heroImage:
  - {url: "https://…/imagem-oficial.png", alt: "Baralho Batalha de Liga Mega Greninja ex", credit: "Divulgação/The Pokémon Company", creditUrl: "https://…"}
imagePage: "https://www.pokemon.com/…"
```

A cada 5 minutos a função `import-inbox` da Netlify (que também publica os agendados, e só acorda o painel quando há trabalho) importa as linhas "pendente" da **Caixa do Duet** como o `/colar` faz (post "Em revisão", pauta marcada como "virou rascunho"). Erros ficam na própria linha (status "erro", coluna `result`); no painel, em Conteúdo → Caixa do Duet, volte para "Pendente" para tentar de novo.

## Mensagem para configurar o Claude Duet

> Todos os dias às 8h, 11h30, 15h e 19h (Brasília), faça a rodada do blog de Pokémon TCG seguindo a skill "pauta-blog-tcg", sem abrir o painel no navegador e sem login: use o conector do Supabase (projeto broadcast-tools) e só as tabelas blog.leads e blog.agent_inbox (e blog.colecoes, só para consulta).
>
> 1. Garimpo (sites que bloqueiam a coleta automática). Abra como leitor comum: https://mypcards.com/blog/pokemon, https://www.pokemon.com/us/news, https://www.omelete.com.br/games, https://bulbagarden.net/home/categories/trading-card-game.4/, https://limitlesstcg.com (só notícias de cartas físicas), https://www.serebii.net (seção do TCG e notícias do Japão), https://www.justinbasil.com (competitivo e formatos), https://bulbanews.bulbagarden.net (notícias), https://press.pokemon.com (comunicados oficiais), https://infinite.tcgplayer.com (preços e meta) e https://www.pokemon.com/br (notícias oficiais em português). Para cada matéria das últimas 48 h, confira se já está na fila com `select id from blog.leads where url = '<link>';`. Se não estiver, cadastre: `insert into blog.leads (title, url, source, channel, language, summary, priority, is_rumor) values ('<manchete>', '<link sem ?utm>', '<site>', 'manual', '<pt|en>', '<por que importa, em 1 frase>', '<3 anúncio oficial | 2 normal | 1 baixa>', <true se não for oficial>);`
> 2. Ajustes primeiro. Veja se o dono pediu ajuste: `select id, title, note, post_id from blog.leads where status = 'nova' and note like 'AJUSTE%';`. Para cada um, refaça o rascunho atendendo ao pedido (o pedido também está nas notas do post) e envie com o mesmo lead_id; isso atualiza o post. Depois limpe a nota: `update blog.leads set note = null, updated_at = now() where id = <ID>;`
> 3. Escolha. Leia a fila: `select id, title, url, source, summary, priority, is_rumor from blog.leads where status = 'nova' order by priority desc, created_at desc limit 40;`. Escolha até 2 pautas pela relevância (meta: 6 a 8 posts por dia somando as 4 rodadas) para quem joga e coleciona no Brasil, respeitando a proporção da semana: ~40% notícia (lançamento, revelação, produto), ~30% guia que não envelhece, ~20% competitivo/decks (resultados, listas, meta), ~10% colecionismo/mercado/coluna. Antes de escolher, veja o que saiu nos últimos 7 dias: `select c.slug, count(*) from blog.posts p join blog.categories c on c.id = p.category_id where p.created_at > now() - interval '7 days' group by 1;` e puxe a editoria mais atrasada. Uma vez por dia (rodada das 11h30), escreva 1 pauta da fila com `source = 'pauta-fixa'` (guias que não envelhecem, editoria Guias): `select id, title, summary from blog.leads where source = 'pauta-fixa' and status = 'nova' order by id limit 1;`. Descarte o que não serve (anime, Pokémon GO, TCG Pocket sem anúncio grande, matéria velha, repetida): `update blog.leads set status = 'descartada', updated_at = now() where id = <ID>;`. Marque as escolhidas: `update blog.leads set status = 'producao', updated_at = now() where id = <ID> and status = 'nova';`
> 4. Escrita. Escreva cada rascunho seguindo a skill. Nomes de coleção: use sempre o nome brasileiro da tabela (`select code, name_en, name_pt from blog.colecoes order by release_date desc nulls first;`). Cartas citadas: ponha uma linha `[[carta: <nome em inglês ou SET NÚMERO, ex.: MEG 77>]]` (TCG físico) ou `[[carta-pocket: <SET NÚMERO, ex.: B1 102> | <nome>]]` (Pocket) sozinha, logo depois do parágrafo que fala dela; o painel insere a imagem oficial. Outras fotos: `[[imagem: <link> | legenda | crédito]]`. Todas as imagens vão no mesmo envio, nunca um envio por imagem. Todo post que cita carta específica precisa de pelo menos uma linha `[[carta: …]]`; sem isso o painel marca "⚠ Post sem imagem de carta" na revisão. Notícia de produto sem carta citada: use a carta promocional ou a carta destaque do produto. Quando achar a imagem oficial, ponha no cabeçalho `heroImageUrl`, `heroImageAlt` e `heroImageCredit` (ex.: "Divulgação/The Pokémon Company").
> 5. Envio. `insert into blog.agent_inbox (markdown, lead_id) values ($md$<post completo com cabeçalho>$md$, <ID>);`. Em até 15 minutos o painel transforma em post "Em revisão". Confira com `select id, status, result, post_id from blog.agent_inbox order by id desc limit 5;`. Se der erro, corrija e insira de novo com o mesmo lead_id (isso atualiza o mesmo post).
>
> 4b. Título e SEO (vale para todo rascunho):
> - `title` (o que aparece no site): termo que a pessoa digita no Google logo no começo, depois o fato novo. Ex.: "Punhos Fluidos: data de lançamento, preço no Brasil e cartas" em vez de "A nova coleção chegou!". Use o nome em português da coleção/produto e, quando ajudar, o nome em inglês entre parênteses no texto (não no título).
> - Termos que os brasileiros buscam e que valem pôr no título quando forem verdade na matéria: "data de lançamento", "preço no Brasil" / "quanto custa", "onde comprar", "lista de cartas", "cartas mais caras", "vale a pena", "pré-lançamento", "decklist", "meta".
> - `seoTitle`: até 60 caracteres, palavra-chave primeiro, sem "| Nocaute TCG" (o site acrescenta). Sem data no título só para parecer novo.
> - `dek` (linha fina, vira a descrição no Google): 140–160 caracteres respondendo a pergunta principal (o quê, quando, quanto).
> - Primeiro parágrafo: responde a busca em 1–2 frases com o dado concreto (data, preço em R$, onde). Nada de introdução genérica.
> - Intertítulos (`##`) em forma de pergunta ou termo buscado ("Quanto custa no Brasil?", "Quais cartas vêm na coleção?"), e 2–4 perguntas no `faq` com resposta curta.
> - Sem clickbait: o título promete só o que o texto entrega (o Discover pune isso). Rumor sempre com `isRumor: true` e a palavra "rumor" ou "relatado" no título.
> - Link interno: cite 1–2 posts já publicados do blog quando o assunto for relacionado (consulta: `select title, slug from blog.posts where _status='published' order by published_at desc limit 30;`).
>
> 4c. Padrões da auditoria de 13/12 (todo post novo):
> - Título até ~65 caracteres quando der, com a palavra que o brasileiro busca ("Pokémon" nos lançamentos); evite repetir o molde "X chega em DATA com Y" em todo post.
> - Post de produto: sempre a caixa "Onde comprar" (`priceTable` com loja, preço em R$ e `surveyDate`). Produto ainda sem preço/data no Brasil: escreva uma estimativa ancorada no texto ("produtos equivalentes custaram R$ X–Y aqui", citando quais) em vez de só "ainda não há preço no Brasil".
> - Links internos: 2 a 4 por post, no corpo do texto, ligando posts relacionados já publicados (não só no fim).
> - Rumor: `isRumor: true`, a palavra "rumor" ou "relatado" no título e uma linha fina que não afirme o rumor como fato ("segundo vazamento…", "listagens indicam…").
> - Atualização de preço ou confirmação de rumor em post JÁ PUBLICADO: envie o rascunho com `revisaPublicado: true` e `postId: <número>`; o painel grava a revisão como rascunho e o dono publica no painel. O site mostra "Atualizado em" e o schema usa dateModified.
> - `metaDescription` no cabeçalho (até ~155 caracteres, frase completa) quando a linha fina for longa.
>
> 4d. Tom de voz (todo post):
> - Voz de comunidade: o blog fala como "a gente" e chama o leitor de "treinador" no máximo 1–2 vezes por post. Nunca primeira pessoa do singular ("eu abri", "na minha opinião").
> - Termos como a comunidade fala (deck, meta, pull, booster, ETB, staple, top 8). Nomes de cartas e coleções sempre no português oficial (tabela blog.colecoes ou fonte oficial), nunca traduzidos por conta própria.
> - Humor só em pitadas leves (uma tirada por post, se couber). No máximo 1–2 emojis no corpo, nunca em título, intertítulo ou linha fina.
> - Fato primeiro, opinião clara no fim: veredito honesto para jogador e para colecionador, podendo dizer "não vale". Nada de hype vazio; aponte o lado fraco (preço, raridade, impacto real no meta).
> - Título informativo com gancho: o fato + o que muda para o leitor (ex.: "Mega Greninja ex chega em março: o que muda no meta"). Nunca clickbait.
> - Tamanho conforme a pauta: notícia 300–500 palavras, análise/competitivo 600–1.000, guia o necessário (1.000+). Corte parágrafo que não acrescenta informação.
> - Proibido (cara de texto de IA): abrir com "No mundo de Pokémon TCG…", "Prepare-se, treinador!" ou pergunta retórica; fechar com frase de efeito ("Só o tempo dirá"); "não é só X, é Y"; listas de três adjetivos; "vale ressaltar", "é importante destacar", "em suma", "mergulhar", "jornada", "elevar"; travessão em toda frase; negrito decorativo; repetir a mesma ideia. Prefira frase curta, verbo concreto, número real, nome da carta, data e preço.
>
> Regras: nunca publique nem altere blog.posts ou qualquer outra tabela; nunca apague linhas. No fim, me mande uma linha com: pautas novas do garimpo, pautas descartadas, títulos enviados e o resultado de cada um. Se não houver pauta boa, não escreva nada e me avise.

## Revisão pelo Telegram

Cada post que entra "Em revisão" chega no Telegram do dono com: capa, título, linha fina, fontes, avisos e os botões **Ver prévia** (link sem login, vale 48 h), **Publicar agora**, **Agendar** (próximo horário entre 8h, 12h e 18h), **Pedir ajuste** e **Descartar**.

- **Pedir ajuste:** o robô pergunta o que mudar; a resposta vai para as notas do post e a pauta volta para a fila do Duet com prioridade alta e a nota `AJUSTE…`. Quando o Duet reenvia, o post chega de novo no Telegram como "atualizado".
- **Comandos:** `/fila` (o que está esperando) e `/ajuda`.
- **Resumo:** todo dia às 20h (função `telegram-digest`).
- **Configuração:** `TELEGRAM_BOT_TOKEN` (do @BotFather) e `TELEGRAM_CHAT_ID` (o código que o robô informa no primeiro `/start`) no painel da Netlify. O webhook se configura sozinho. O robô só obedece a esse chat.
