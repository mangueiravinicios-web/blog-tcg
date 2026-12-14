// Único JavaScript do site (~1 KB): alternar tema e carregar vídeos sob demanda.

const root = document.documentElement

document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
  const sync = () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches
    btn.setAttribute('aria-pressed', String(dark))
    btn.setAttribute('aria-label', dark ? 'Usar tema claro' : 'Usar tema escuro')
  }
  sync()
  btn.addEventListener('click', () => {
    const dark = btn.getAttribute('aria-pressed') === 'true'
    root.dataset.theme = dark ? 'claro' : 'escuro'
    try {
      localStorage.setItem('tema', root.dataset.theme)
    } catch {}
    sync()
  })
})

document.querySelectorAll<HTMLAnchorElement>('a[data-yt]').forEach((a) => {
  a.addEventListener('click', (ev) => {
    ev.preventDefault()
    const iframe = document.createElement('iframe')
    iframe.src = `https://www.youtube-nocookie.com/embed/${a.dataset.yt}?autoplay=1`
    iframe.title = a.closest('figure')?.querySelector('figcaption')?.textContent ?? 'Vídeo'
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'
    iframe.allowFullscreen = true
    a.replaceWith(iframe)
  })
})

// Posts de hoje mostram a hora ("hoje, 14h32"). Feito no navegador porque o site é estático.
{
  const TZ = 'America/Sao_Paulo'
  const day = (d: Date) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  const today = day(new Date())
  const yesterday = day(new Date(Date.now() - 864e5))
  document.querySelectorAll<HTMLTimeElement>('time[data-relative]').forEach((t) => {
    const d = new Date(t.dateTime)
    if (isNaN(+d)) return
    const hm = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(d).replace(':', 'h')
    const k = day(d)
    if (k === today) t.textContent = `hoje, ${hm}`
    else if (k === yesterday) t.textContent = `ontem, ${hm}`
  })
}
