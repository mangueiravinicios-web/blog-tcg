// Depois de cada deploy, avisa Bing/Yandex/Seznam/Naver (IndexNow) das URLs do sitemap,
// para as matérias novas serem rastreadas em minutos em vez de dias.
const KEY = 'd8dc7d5820c4516c00f6e934a42c42f8'

export default async () => {
  const base = (process.env.URL || '').replace(/\/$/, '')
  if (!base || base.endsWith('.netlify.app')) return new Response('sem domínio próprio, pulando')
  const urls: string[] = []
  const grab = async (u: string) => {
    const xml = await (await fetch(u)).text()
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      if (m[1].endsWith('.xml')) await grab(m[1]); else urls.push(m[1])
    }
  }
  await grab(base + '/sitemap-index.xml')
  if (!urls.length) return new Response('sitemap vazio')
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(base).host, key: KEY, keyLocation: base + '/' + KEY + '.txt', urlList: urls.slice(0, 10000) }),
  })
  return new Response('IndexNow ' + res.status + ' · ' + urls.length + ' URLs')
}
