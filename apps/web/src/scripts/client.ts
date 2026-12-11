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
