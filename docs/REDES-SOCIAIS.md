# Redes sociais (Buffer, grátis)

Cada post publicado vai sozinho para **X, Threads e Instagram** pelo Buffer, em até 15 minutos.

## Como funciona

1. Ao **aprovar** um post, o painel gera os três textos na aba **Redes sociais** (dá para editar).
   - **X:** título + destaque (ou linha fina) + link, até 280 (o link conta 23).
   - **Threads:** título + linha fina + destaque + link, até 500.
   - **Instagram:** título, linha fina, destaque, "Matéria completa no link da bio" e hashtags.
2. Ao **publicar**, a cada 10 min o painel procura posts publicados há 5 min–48 h ainda não divulgados.
   Espera o site estar no ar e envia ao Buffer:
   - X e Threads com a imagem horizontal (foto de destaque ou capa automática);
   - Instagram com a **capa vertical 4:5** gerada em `/social/<editoria>/<slug>.png`.
3. O resultado fica em **Conteúdo → Divulgações**. Se uma rede falhar, ela é tentada de novo (até 3 vezes) sem repetir as outras.
   Para reenviar tudo, apague o registro do post.

Opções por post: desmarcar **Divulgar nas redes ao publicar**, ou escolher **No próximo horário da fila do Buffer** em vez de "Assim que publicar".

## Configurar (uma vez, no computador)

1. Crie a conta grátis em buffer.com e conecte **Instagram** (conta Profissional: Criador ou Empresa), **Threads** e **X**.
2. Em https://publish.buffer.com/settings/api, gere uma chave com todas as permissões.
3. Na Netlify, site **blog-tcg-painel** → variáveis: `BUFFER_API_KEY=<chave>`. Faça um novo deploy.
4. (Opcional) Confira localmente: `BUFFER_API_KEY=... pnpm --filter cms buffer:canais`.

O painel usa o primeiro canal de cada rede. Só preencha `BUFFER_CHANNEL_X`, `BUFFER_CHANNEL_THREADS` e `BUFFER_CHANNEL_INSTAGRAM` se tiver mais de um.

## Limites do plano grátis

3 canais, 10 posts na fila por canal, API com 600 chamadas por dia (cada post usa umas 8). Com "Assim que publicar", a fila nunca enche.

## Agentes (Duet/Muse)

O JSON ou frontmatter do rascunho aceita `social: { x, threads, instagram, mode: agora|fila }`. Se faltar, o painel gera ao aprovar.
