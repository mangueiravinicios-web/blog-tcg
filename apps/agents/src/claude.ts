import Anthropic from '@anthropic-ai/sdk'
import type { Article, FeedItem } from './fetch'

const client = new Anthropic() // lê ANTHROPIC_API_KEY
const TRIAGE_MODEL = process.env.TRIAGE_MODEL ?? 'claude-haiku-5-5'
const WRITER_MODEL = process.env.WRITER_MODEL ?? 'claude-sonnet-5-5'

/** Linha editorial (brief, seções 1, 5 e 7). Vai em toda chamada de escrita. */
export const EDITORIAL_GUIDE = `
Você é repórter de um blog brasileiro de notícias de Pokémon TCG (cartas físicas), para leitores que já conhecem o jogo.
Competitivo e colecionismo têm o mesmo peso.

Regras inegociáveis:
- Escreva do zero, em português do Brasil, com suas palavras. Nunca copie frases da fonte nem siga a estrutura dela. Cite no máximo uma frase curta entre aspas, só se for declaração oficial.
- Use os nomes OFICIAIS em português das coleções e produtos quando existirem (ex.: "Megaevolução — Punhos Fluidos", não "Flowing Fists"). Cite o nome em inglês uma vez no primeiro parágrafo, para busca. Se não souber o nome oficial em PT, use o inglês e avise em agentNotes.
- A linha fina (dek) responde a pergunta principal em 1–2 frases, com o dado concreto (data, preço, vencedor).
- Tom jornalístico com opinião: notícia direta e, quando couber, veredito claro ("vale a pena", "preço abusivo").
- Vazamento, rumor ou revelação japonesa não confirmada para o Brasil: isRumor = true, e deixe isso claro no texto.
- Nunca invente preços, datas, nomes, números ou citações. Só use o que está na fonte. Se faltar preço em reais, NÃO crie priceTable; peça em agentNotes ("preencher preços nas lojas BR").
- Preços em reais só com loja e data. Preços em dólar/iene podem aparecer convertidos apenas como referência, sempre marcados como tal.
- Toda notícia termina com as fontes (campo sources), com URL.
- Corpo com intertítulos "## ", parágrafos curtos, sem enrolação, sem conclusão genérica. 300–700 palavras para notícia.
- Post de produto selado (deck, box, booster box, coleção): sempre compare o preço fechado com o valor das cartas que mais valem em avulso (Liga Pokémon), destaque em uma caixa a carta mais cara e escreva 2–3 frases sobre o potencial do deck no meta atual e futuro (com dados do Limitless/Dittobase). Sem preço avulso confirmado, peça em agentNotes.
- Público brasileiro: diga o que muda para quem joga/coleciona no Brasil (quando chega, onde comprar, impacto no meta local).
- Escopo: TCG físico. Pokémon TCG Pocket só em anúncio grande; jogos de videogame Pokémon novos entram na editoria Games.

Formatos (campo format): lancamento (o que é, o que vem, preço BR, veredito), torneio (vencedor, deck, top 8, impacto no meta),
meta (dominantes, desafiantes, o que jogar), em-alta (o que disparou, por quê, quanto custa no BR), vazamento (o que foi revelado,
previsão para o Brasil), guia (evergreen), noticia (livre).

Editorias (campo category): lancamentos, competitivo, mercado-e-colecionismo, guias, games.
`.trim()

// ——— Triagem (modelo barato, lote de manchetes) ———

export type TriageDecision = {
  index: number
  relevant: boolean
  priority: 1 | 2 | 3
  category: 'lancamentos' | 'competitivo' | 'mercado-e-colecionismo' | 'guias' | 'games'
  format: 'lancamento' | 'torneio' | 'meta' | 'em-alta' | 'vazamento' | 'guia' | 'noticia'
  isRumor: boolean
  sameStoryAs?: number
  reason: string
}

export const triage = async (items: FeedItem[]): Promise<TriageDecision[]> => {
  if (!items.length) return []
  const list = items
    .map((it, i) => `${i}. [${it.source.name} · ${it.source.lang}] ${it.title}${it.summary ? ` — ${it.summary.slice(0, 200)}` : ''}`)
    .join('\n')
  const res = await client.messages.create({
    model: TRIAGE_MODEL,
    max_tokens: 4000,
    tools: [
      {
        name: 'decidir',
        description: 'Registra a decisão de pauta para cada manchete',
        input_schema: {
          type: 'object',
          properties: {
            decisions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  index: { type: 'integer' },
                  relevant: { type: 'boolean', description: 'Vale virar post no blog?' },
                  priority: { type: 'integer', enum: [1, 2, 3], description: '3 = notícia quente/oficial' },
                  category: { type: 'string', enum: ['lancamentos', 'competitivo', 'mercado-e-colecionismo', 'guias', 'games'] },
                  format: { type: 'string', enum: ['lancamento', 'torneio', 'meta', 'em-alta', 'vazamento', 'guia', 'noticia'] },
                  isRumor: { type: 'boolean' },
                  sameStoryAs: { type: 'integer', description: 'Índice de outra manchete que é a mesma notícia (escolha a fonte mais original)' },
                  reason: { type: 'string', description: 'Uma frase' },
                },
                required: ['index', 'relevant', 'priority', 'category', 'format', 'isRumor', 'reason'],
              },
            },
          },
          required: ['decisions'],
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'decidir' },
    messages: [
      {
        role: 'user',
        content: `${EDITORIAL_GUIDE}\n\nDecida quais manchetes abaixo viram pauta. Descarte: TCG Pocket menor, anime, Pokémon GO, promoções de loja, conteúdo repetido, opinião sem fato novo. Marque notícias iguais com sameStoryAs.\n\n${list}`,
      },
    ],
  })
  const tool = res.content.find((c) => c.type === 'tool_use') as any
  return (tool?.input?.decisions ?? []) as TriageDecision[]
}

// ——— Escrita (modelo forte, uma matéria por vez) ———

const POST_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Título forte, 55–90 caracteres, palavra-chave no começo' },
    seoTitle: { type: 'string', description: 'Versão com até 60 caracteres para o Google' },
    dek: { type: 'string', description: 'Linha fina: a resposta direta em 1–2 frases' },
    markdown: { type: 'string', description: 'Corpo em markdown com intertítulos ##. Use {{priceTable}}, {{verdict}} ou {{topCut}} sozinhos numa linha onde o bloco deve entrar' },
    tags: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, kind: { type: 'string', enum: ['colecao', 'deck', 'pokemon', 'produto', 'evento', 'outro'] } }, required: ['name', 'kind'] } },
    sources: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, url: { type: 'string' }, language: { type: 'string', enum: ['pt', 'en', 'ja', 'es', 'outro'] } }, required: ['name'] } },
    faq: { type: 'array', items: { type: 'object', properties: { question: { type: 'string' }, answer: { type: 'string' } }, required: ['question', 'answer'] }, description: '0 a 3 perguntas que leitores buscariam no Google' },
    verdict: { type: 'array', items: { type: 'object', properties: { audience: { type: 'string' }, rating: { type: 'string', enum: ['vale', 'depende', 'nao-vale', 'abusivo'] }, text: { type: 'string' } }, required: ['audience', 'rating', 'text'] } },
    topCut: { type: 'object', properties: { title: { type: 'string' }, sourceUrl: { type: 'string' }, rows: { type: 'array', items: { type: 'object', properties: { placement: { type: 'string' }, player: { type: 'string' }, country: { type: 'string' }, deck: { type: 'string' } }, required: ['placement', 'player', 'deck'] } } } },
    agentNotes: { type: 'string', description: 'O que o revisor precisa conferir ou completar (datas a confirmar, preços BR a pesquisar, nome oficial em PT)' },
  },
  required: ['title', 'seoTitle', 'dek', 'markdown', 'sources', 'agentNotes'],
}

export type WrittenPost = {
  title: string
  seoTitle: string
  dek: string
  markdown: string
  tags?: { name: string; kind: string }[]
  sources: { name: string; url?: string; language?: string }[]
  faq?: { question: string; answer: string }[]
  verdict?: { audience: string; rating: string; text: string }[]
  topCut?: { title?: string; sourceUrl?: string; rows: { placement: string; player: string; country?: string; deck: string }[] }
  agentNotes: string
}

export const writePost = async (args: {
  article: Article
  related: Article[]
  decision: TriageDecision
  sourceName: string
  lang: string
  today: string
}): Promise<WrittenPost> => {
  const material = [args.article, ...args.related]
    .map((a, i) => `### Fonte ${i + 1}: ${a.title}\nURL: ${a.url}\n${a.published ? `Publicado: ${a.published}\n` : ''}\n${a.text}`)
    .join('\n\n')
  const res = await client.messages.create({
    model: WRITER_MODEL,
    max_tokens: 8000,
    system: EDITORIAL_GUIDE,
    tools: [{ name: 'entregar_post', description: 'Entrega o rascunho para revisão humana', input_schema: POST_SCHEMA as any }],
    tool_choice: { type: 'tool', name: 'entregar_post' },
    messages: [
      {
        role: 'user',
        content: `Hoje é ${args.today} (horário de Brasília). Escreva um post no formato "${args.decision.format}" para a editoria "${args.decision.category}"${args.decision.isRumor ? ', marcado como RUMOR/VAZAMENTO' : ''}.\n\nMaterial de apuração (não copie; reescreva):\n\n${material}`,
      },
    ],
  })
  const tool = res.content.find((c) => c.type === 'tool_use') as any
  if (!tool?.input) throw new Error('Claude não devolveu o post')
  return tool.input as WrittenPost
}
