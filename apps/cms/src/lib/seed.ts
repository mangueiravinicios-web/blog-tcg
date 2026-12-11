/**
 * Popula o banco com a estrutura inicial: editorias, lojas, páginas institucionais,
 * identidade, um administrador e os dois posts de exemplo do brief (seção 12).
 *
 *   SEED_ADMIN_EMAIL=voce@email.com SEED_ADMIN_PASSWORD=... pnpm seed
 *
 * Idempotente: pode rodar de novo sem duplicar nada.
 * Os posts de exemplo existem para visualizar o layout — revise preços e dados antes de ir ao ar.
 */
import type { Payload } from 'payload'
import { block, h, link, p, root, text, ul } from './lexicalBuild'

export type SeedOptions = { email: string; password: string; agentApiKey?: string; siteUrl?: string }

export const runSeed = async (payload: Payload, opts: SeedOptions) => {


  const upsert = async (collection: any, where: any, data: any, opts: any = {}) => {
    const found = await payload.find({ collection, where, limit: 1, depth: 0, draft: true, overrideAccess: true })
    if (found.docs[0]) return found.docs[0]
    return payload.create({ collection, data, overrideAccess: true, ...opts })
  }

  // ——— Administrador ———
  const { email, password } = opts
  const admin = await upsert(
    'users',
    { email: { equals: email } },
    {
      email,
      password,
      name: 'Vini Mangueira',
      roles: ['admin'],
      showAsAuthor: true,
      jobTitle: 'Editor-chefe',
      bio: 'Operador de broadcast que há três anos trabalha na transmissão do Internacional Latino-Americano de Pokémon TCG em São Paulo. Cresceu com Pokémon na TV aberta, teve carta falsa na infância e só comprou as originais depois de começar a trabalhar. Hoje joga para evoluir no competitivo, coleciona com o pé no chão e escreve sobre lançamentos, preços e meta para quem está chegando.',
    },
  )
  await upsert(
    'users',
    { email: { equals: 'agente@exemplo.com' } },
    {
      email: 'agente@exemplo.com',
      password: crypto.randomUUID(),
      name: 'Agente de pautas',
      roles: ['agent'],
      showAsAuthor: false,
      enableAPIKey: true,
      apiKey: opts.agentApiKey ?? crypto.randomUUID(),
    },
  )

  // ——— Contas dos agentes de navegador (Duet escreve, Muse envia pautas) ———
  for (const [name, mail, pass] of [
    ['Duet (redação)', 'duet@agentes.local', process.env.SEED_DUET_PASSWORD],
    ['Muse (pautas)', 'muse@agentes.local', process.env.SEED_MUSE_PASSWORD],
  ] as const) {
    if (!pass) continue
    await upsert('users', { email: { equals: mail } }, { email: mail, password: pass, name, roles: ['agent'], showAsAuthor: false })
  }

  // ——— Editorias (seção 6) ———
  const categories = [
    ['Lançamentos', 'Coleções, produtos, datas no Brasil, pré-vendas e reposições de Pokémon TCG.'],
    ['Competitivo', 'Resultados de torneios, decklists, meta, rotação, banlist e calendário de eventos.'],
    ['Mercado e Colecionismo', 'Preços em alta e em queda, cartas caras, leilões, grading e selados.'],
    ['Guias', 'Vale a pena? Onde comprar mais barato, como montar deck e por onde começar no TCG.'],
    ['Games', 'Novos jogos de videogame Pokémon e os grandes anúncios do Pokémon TCG Pocket.'],
  ] as const
  const cat: Record<string, any> = {}
  for (const [i, [name, description]] of categories.entries()) {
    cat[name] = await upsert('categories', { name: { equals: name } }, { name, description, order: (i + 1) * 10 })
  }

  // ——— Lojas (seção 8) ———
  const storeNames = [
    ['MYP Cards', 'https://mypcards.com', 'marketplace'],
    ['Liga Pokémon', 'https://www.ligapokemon.com.br', 'marketplace'],
    ['Papelaria Iguapel', 'https://www.iguapel.com.br', 'loja'],
    ['Collecta TCG', '', 'loja'],
    ['Action New', '', 'loja'],
    ['Amazon', 'https://www.amazon.com.br', 'varejo'],
    ['Mercado Livre', 'https://www.mercadolivre.com.br', 'marketplace'],
    ['Shopee', 'https://shopee.com.br', 'marketplace'],
    ['Varejo (média)', '', 'varejo'],
  ] as const
  const store: Record<string, any> = {}
  for (const [name, website, kind] of storeNames) {
    store[name] = await upsert('stores', { name: { equals: name } }, { name, website, kind })
  }

  // ——— Tags ———
  const tag = async (name: string, kind: string) => upsert('tags', { name: { equals: name } }, { name, kind })
  const tGreninja = await tag('Mega Greninja ex', 'pokemon')
  const tBatalha = await tag('Baralho Batalha de Liga', 'produto')
  const tDragapult = await tag('Dragapult ex', 'deck')
  const tMeta = await tag('Meta', 'outro')
  const tRegional = await tag('Regionais', 'evento')

  // ——— Páginas institucionais (E-E-A-T) ———
  const pages = [
    {
      title: 'Sobre',
      summary: 'Quem faz o blog, como trabalhamos e por que dá para confiar no que publicamos.',
      content: root(
        p('Somos um blog de notícias de Pokémon TCG feito no Brasil, para quem joga e para quem coleciona. Cobrimos lançamentos com preços em reais por loja, resultados e meta do competitivo, mercado e colecionismo, com o mesmo cuidado para os dois lados do hobby.'),
        h('h2', 'Quem escreve'),
        p('O blog é editado por Vini Mangueira, operador de broadcast em São Paulo. A paixão começou cedo, com o anime na TV aberta e os primeiros filmes no cinema. Na infância, na periferia, carta original era cara demais: as primeiras foram falsas. As originais vieram só depois do primeiro emprego, e com elas a vontade de entender preço, lançamento e onde comprar sem pagar caro.'),
        p('Há três anos o Vini trabalha na transmissão do Internacional Latino-Americano de Pokémon TCG, em São Paulo. Foi vendo de perto famílias, crianças e grupos de amigos competindo com respeito que ele decidiu levar o jogo a sério. Hoje joga para evoluir, prefere decks fora do óbvio e coleciona sem exagero, porque sabe que dá para gastar sem fim.'),
        p('É desse lugar que o blog fala: de quem está aprendendo, conta cada real e quer saber se um produto vale a pena antes de comprar.'),
        h('h2', 'Como produzimos'),
        p('Monitoramos fontes oficiais, lojas e a comunidade em vários idiomas. Cada notícia é reescrita do zero, com as fontes citadas no fim e a data da pesquisa de preços. Rumores e vazamentos levam um selo próprio e nunca se misturam com informação oficial. Nenhum texto é publicado sem revisão humana.'),
        h('h2', 'Independência'),
        p('Algumas lojas têm links de afiliado. A comissão não muda a ordem dos preços nem os nossos vereditos: se um produto está caro, dizemos que está caro.'),
      ),
    },
    {
      title: 'Política editorial',
      summary: 'Nossos padrões de apuração, correção, uso de fontes e tratamento de rumores.',
      content: root(
        ul([
          'Fontes citadas em todo post, com link quando houver.',
          'Preços em reais, por loja, sempre com a data da pesquisa.',
          'Rumores e vazamentos identificados com selo e separados do oficial.',
          'Erros corrigidos de forma visível, com a data da atualização.',
          'Imagens oficiais usadas com crédito; nada copiado de outros portais.',
        ]),
      ),
    },
    {
      title: 'Transparência',
      summary: 'Como o blog se mantém: links de afiliado e, futuramente, anúncios discretos.',
      content: root(p('O blog participa dos programas Amazon Associados, Shopee Afiliados e Mercado Livre Afiliados. Quando você compra por um desses links, podemos receber uma comissão, sem custo extra para você.')),
    },
  ]
  for (const pg of pages) {
    await upsert('pages', { title: { equals: pg.title } }, { ...pg, _status: 'published' })
  }

  // ——— Identidade e afiliados ———
  await payload.updateGlobal({
    slug: 'site-settings',
    overrideAccess: true,
    data: {
      siteName: 'Nocaute TCG',
      siteUrl: opts.siteUrl ?? 'http://localhost:4321',
      socials: [{ network: 'youtube', url: 'https://www.youtube.com/' }],
    },
  })

  // ——— Posts de exemplo (seção 12) ———
  const ctx = { context: { internalPublish: true, skipRebuild: true } }
  const survey = '2026-12-11T13:00:00.000Z'

  // O post do Mega Greninja ex agora é um rascunho real em rascunhos/ (importado pelo fluxo normal).

  await upsert(
    'posts',
    { slug: { equals: 'dragapult-deck-a-ser-batido-meta' } },
    {
      title: 'Dragapult é o deck a ser batido: um terço dos pontos dos grandes torneios é dele',
      slug: 'dragapult-deck-a-ser-batido-meta',
      generateSlug: false,
      dek: 'Dragapult ex soma 33% dos pontos nos grandes torneios recentes, mas não venceu todos: Basic Box levou Las Vegas, Slowking ganhou Stuttgart e N’s Zoroark foi campeão do Internacional em São Paulo.',
      format: 'meta',
      category: cat['Competitivo'].id,
      tags: [tDragapult.id, tMeta.id, tRegional.id],
      authors: [admin.id],
      editorialStatus: 'publicado',
      _status: 'published',
      publishedAt: '2026-12-11T15:00:00.000Z',
      social: { enabled: false }, // exemplo: não vai para as redes
      dataAsOf: survey,
      content: root(
        h('h2', 'Decks dominantes'),
        p('Dragapult ex concentra ', text('33% dos pontos', 1), ' distribuídos nos grandes torneios do circuito. É o deck mais jogado e o mais consistente no topo das chaves.'),
        h('h2', 'Quem venceu os últimos grandes eventos'),
        ul([
          'Las Vegas: Basic Box campeão',
          'Stuttgart: Slowking campeão',
          'Internacional de São Paulo: N’s Zoroark campeão',
        ]),
        h('h2', 'O que isso significa para você'),
        p('Se você vai a um torneio local, espere enfrentar Dragapult em boa parte das rodadas. Leve ao menos um plano contra ele — e lembre que os campeões recentes foram justamente decks que sabem punir quem só se preparou para o favorito.'),
        p('Dados: ', link('Limitless TCG', 'https://limitlesstcg.com'), ' e Dittobase.'),
      ),
      sources: [
        { name: 'Limitless TCG', url: 'https://limitlesstcg.com', language: 'en' },
        { name: 'Dittobase', language: 'en' },
      ],
    },
    ctx,
  )


  payload.logger.info(`Seed concluído. Admin: ${email}`)
}

/** No primeiro boot em produção: se o banco está vazio e SEED_ADMIN_* existem, popula sozinho. */
export const seedIfEmpty = async (payload: Payload) => {
  const email = process.env.SEED_ADMIN_EMAIL
  const password = process.env.SEED_ADMIN_PASSWORD
  if (!email || !password) return
  const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true })
  if (totalDocs > 0) return
  payload.logger.info('[seed] banco vazio — criando estrutura inicial')
  await runSeed(payload, { email, password, agentApiKey: process.env.SEED_AGENT_API_KEY, siteUrl: process.env.WEB_PUBLIC_URL })
}
