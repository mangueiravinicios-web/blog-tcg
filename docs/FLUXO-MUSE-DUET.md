# Fluxo gratuito: coleta automática + Muse + Claude Duet

```
GitHub Actions (grátis, a cada 2 h) ─┐
                                     ├─▶ Fila de Pautas (/pautas) ─▶ Claude Duet escreve ─▶ /colar ─▶ Painel: "Em revisão" ─▶ você aprova
Muse (redes sociais, plano grátis) ──┘
```

| Peça | Faz | Custo |
|---|---|---|
| `collect` (GitHub Actions) | Lê os feeds das fontes e joga manchetes novas na fila de Pautas | Grátis |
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

A cada 5 minutos a função `import-inbox` da Netlify importa as linhas "pendente" da **Caixa do Duet** como o `/colar` faz (post "Em revisão", pauta marcada como "virou rascunho"). Erros ficam na própria linha (status "erro", coluna `result`); no painel, em Conteúdo → Caixa do Duet, volte para "Pendente" para tentar de novo.

## Mensagem para configurar o Claude Duet

> Nos dias úteis às 8h, 11h30 e 16h30 (Brasília), rode a skill "pauta-blog-tcg" sem abrir o painel no navegador: use o conector do Supabase (projeto broadcast-tools). Leia a fila com `select id, title, url, source, summary, priority, is_rumor from blog.leads where status = 'nova' order by priority desc, created_at desc limit 30;`, escolha até 2 pautas e marque cada uma com `update blog.leads set status = 'producao', updated_at = now() where id = <ID> and status = 'nova';`. Escreva o rascunho seguindo a skill, com `heroImageUrl`, `heroImageAlt` e `heroImageCredit` no cabeçalho quando achar a imagem oficial, e envie com `insert into blog.agent_inbox (markdown, lead_id) values ($md$<post completo com cabeçalho>$md$, <ID>);`. Não altere nenhuma outra tabela do schema blog. Em até 5 minutos o painel transforma o envio em post "Em revisão"; confira com `select status, result, post_id from blog.agent_inbox order by id desc limit 5;`. Para corrigir um rascunho, insira de novo com o mesmo lead_id. No fim da rodada, me mande uma linha com os títulos enviados e o resultado de cada um. Se não houver pauta boa, não escreva nada e me avise.
