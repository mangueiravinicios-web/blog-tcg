import type { ReactNode } from 'react'

export const metadata = { title: 'Ferramentas do blog', robots: { index: false, follow: false } }

const css = `
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#fafaf9;color:#1a1a1a}
main{max-width:860px;margin:0 auto;padding:24px 16px 64px}h1{font-size:1.5rem;margin:0 0 4px}p.sub{color:#666;margin:0 0 20px}
label{display:block;font-weight:600;margin:16px 0 6px}input,select,textarea{width:100%;font:inherit;padding:10px 12px;border:1px solid #d6d6d2;border-radius:8px;background:#fff}
textarea{min-height:420px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px}
button{margin-top:18px;font:inherit;font-weight:600;padding:12px 20px;border:0;border-radius:8px;background:#d93d25;color:#fff;cursor:pointer}
.ok{background:#e8f5ec;border:1px solid #b6dfc2;padding:12px 14px;border-radius:8px}.err{background:#fdecea;border:1px solid #f3b8b0;padding:12px 14px;border-radius:8px}
nav{display:flex;gap:16px;margin-bottom:20px;font-size:14px}nav a{color:#d93d25}
table{width:100%;border-collapse:collapse;font-size:14px;background:#fff}th,td{text-align:left;padding:8px;border-bottom:1px solid #eee;vertical-align:top}
code{background:#f0efec;padding:1px 5px;border-radius:4px}
`

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <main>
          <nav>
            <a href="/pautas">Pautas novas</a>
            <a href="/pauta">Enviar pauta</a>
            <a href="/colar">Colar rascunho</a>
            <a href="/admin">Painel</a>
          </nav>
          {children}
        </main>
      </body>
    </html>
  )
}
