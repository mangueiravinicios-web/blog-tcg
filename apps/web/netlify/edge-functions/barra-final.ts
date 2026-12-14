// /lancamentos → 301 /lancamentos/ (o site usa sempre barra final; evita conteúdo duplicado e 404).
// Arquivos (com ponto no último trecho) e caminhos internos passam direto.
export default async (req: Request) => {
  const url = new URL(req.url)
  const last = url.pathname.split('/').pop() ?? ''
  if (url.pathname.endsWith('/') || last.includes('.')) return
  url.pathname += '/'
  return Response.redirect(url.toString(), 301)
}

export const config = {
  path: '/*',
  excludedPath: ['/_astro/*', '/_pagefind/*', '/.netlify/*', '/fonts/*', '/capas/*', '/social/*', '/ir/*'],
}
