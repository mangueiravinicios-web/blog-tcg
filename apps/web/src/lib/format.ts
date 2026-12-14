const TZ = 'America/Sao_Paulo'

export const formatDate = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }).format(new Date(iso)) : ''

export const formatDateTime = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(iso))
    : ''

export const formatDay = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        // Datas "só dia" salvas à meia-noite UTC são exibidas sem conversão de fuso
        timeZone: /T00:00:00(\.000)?Z$/.test(iso) ? 'UTC' : TZ,
      }).format(new Date(iso))
    : ''

export const brl = (n?: number | null) =>
  typeof n === 'number' ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n) : ''

export const readingMinutes = (text: string) => Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220))

export const escapeHtml = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** "[Rumor] " antes do título quando o post é rumor (sem duplicar se o título já começa assim). */
export const rumorTitle = (title: string, isRumor?: boolean | null) =>
  isRumor && !/^\s*\[?rumor\b/i.test(title) ? `[Rumor] ${title}` : title
