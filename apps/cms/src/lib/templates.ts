import { block, h, p, root } from './lexicalBuild'

export const POST_FORMATS = [
  { label: 'Lançamento com preço BR', value: 'lancamento' },
  { label: 'Resultado de torneio', value: 'torneio' },
  { label: 'Relatório de meta', value: 'meta' },
  { label: 'Carta/produto em alta', value: 'em-alta' },
  { label: 'Vazamento do Japão', value: 'vazamento' },
  { label: 'Guia evergreen', value: 'guia' },
  { label: 'Notícia livre', value: 'noticia' },
] as const

export type PostFormat = (typeof POST_FORMATS)[number]['value']

const hint = (t: string) => p(`[${t}]`)

/** Estrutura inicial do corpo de cada formato (seção 7 do brief). */
export const templateFor = (format: PostFormat) => {
  switch (format) {
    case 'lancamento':
      return root(
        h('h2', 'O que é'), hint('Produto, coleção, data de chegada ao Brasil'),
        h('h2', 'O que vem na caixa'), hint('Lista do conteúdo'),
        h('h2', 'Quanto custa no Brasil'),
        block('priceTable', { title: 'Preços no Brasil', offers: [] }),
        h('h2', 'Vale mais fechado ou aberto?'), hint('Some as cartas que mais valem em avulso e compare com o preço da caixa'),
        block('cardValue', { title: 'Vale mais fechado ou aberto?', priceSource: 'Liga Pokémon e MYP Cards', cards: [] }),
        h('h2', 'Potencial no meta'), hint('Duas ou três frases: o deck é competitivo hoje? E com as próximas coleções?'),
        h('h2', 'Veredito'),
        block('verdict', { items: [{ audience: 'Jogador', rating: 'vale', text: '' }, { audience: 'Colecionador', rating: 'depende', text: '' }] }),
      )
    case 'torneio':
      return root(
        h('h2', 'Quem venceu'), hint('Campeão, deck, contexto do evento'),
        block('topCut', { title: 'Top 8', rows: [] }),
        h('h2', 'A lista campeã'), hint('Insira um bloco Decklist'),
        h('h2', 'Impacto no meta'), hint('O que muda para quem joga no Brasil'),
      )
    case 'meta':
      return root(
        h('h2', 'Decks dominantes'), hint('Participação e motivo'),
        h('h2', 'Desafiantes'), hint('Quem está subindo'),
        h('h2', 'O que jogar agora'), hint('Recomendação prática, inclusive opção barata'),
        h('h2', 'O que isso significa para você'), hint('Leitura para o jogador brasileiro'),
      )
    case 'em-alta':
      return root(
        h('h2', 'O que disparou'), hint('Carta/produto, variação de preço e período'),
        h('h2', 'Por quê'), hint('Causa: meta, reimpressão, hype, escassez'),
        h('h2', 'Quanto custa no Brasil'),
        block('priceTable', { title: 'Preços no Brasil', offers: [] }),
        h('h2', 'Vale comprar agora?'),
        block('verdict', { items: [{ audience: 'Colecionador', rating: 'depende', text: '' }] }),
      )
    case 'vazamento':
      return root(
        block('callout', { kind: 'rumor', title: 'Informação não oficial', text: 'Este conteúdo se baseia em vazamento/revelação japonesa ainda não confirmada para o Brasil.' }),
        h('h2', 'O que foi revelado'), hint('Cartas, coleção, data no Japão'),
        h('h2', 'Quando deve chegar ao Brasil'), hint('Previsão com base no histórico de lançamentos'),
        h('h2', 'Impacto no jogo e na coleção'), hint('Análise'),
      )
    case 'guia':
      return root(
        h('h2', 'Resposta rápida'), hint('A resposta direta em 2–3 frases'),
        h('h2', 'Passo a passo'), hint('Desenvolvimento'),
        h('h2', 'Perguntas frequentes'), hint('Preencha também a aba "Perguntas frequentes" para gerar dados estruturados'),
      )
    default:
      return root(p(''))
  }
}
