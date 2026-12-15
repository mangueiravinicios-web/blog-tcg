# Créditos da Netlify (plano Personal, 1.000/ciclo)

Custos: deploy de produção 15 · compute 10/GB-h · banda 20/GB · 2 por 10 mil requisições. Deploy Preview e branch deploy: grátis (e desligados pelo `ignore` do netlify.toml).

## Regras (15/12/2026)

- **Site (blog-tcg):** 1 build por dia útil, às 18h de Brasília (`apps/cms/netlify/functions/site-build.mts`), só se algo público mudou (posts, páginas, editorias, tags, afiliados, redirecionamentos, identidade, lojas). Segunda cobre o fim de semana.
- **Exceção:** notícia urgente ou correção crítica → comando `/publicarsite` no Telegram (15 créditos). Excluir um post não dispara o build diário: use `/publicarsite` se precisar tirar do ar no mesmo dia.
- **Commits:** só buildam o app que mudou, na main. Commit só de docs não builda nada. Agrupar mudanças de código num push só.
- **Rotinas do painel:** importação a cada 15 min, divulgação a cada 20 min (só acorda o painel se há post de até 30 h ainda não divulgado), capas a cada 2 h.
- **Image CDN:** ~300 imagens/dia, ~12 MB: menos de 0,3 crédito/dia. Mantido.
