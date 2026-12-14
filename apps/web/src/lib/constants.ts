export const PER_PAGE = 15

/** SEO das editorias: título com palavra-chave e descrição de ~150 caracteres (a descrição curta do painel segue na página). */
export const CATEGORY_SEO: Record<string, { title: string; description: string }> = {
  lancamentos: {
    title: 'Lançamentos de Pokémon TCG: coleções, datas e preços no Brasil',
    description: 'Novas coleções e produtos de Pokémon TCG: datas de lançamento, preços em reais, pré-vendas e reposições no Brasil, com o que vem em cada caixa.',
  },
  competitivo: {
    title: 'Pokémon TCG competitivo: torneios, decklists e meta',
    description: 'Resultados de torneios de Pokémon TCG no Brasil e no mundo, decklists vencedoras, meta, rotação, banlist e o calendário de Regionais e do Mundial.',
  },
  'mercado-e-colecionismo': {
    title: 'Mercado e colecionismo de Pokémon TCG: preços e cartas raras',
    description: 'Quanto valem as cartas de Pokémon TCG: preços em reais, cartas raras, slabs PSA, golpes e falsificações, e o que vale a pena guardar na coleção.',
  },
  guias: {
    title: 'Guias de Pokémon TCG: como jogar, montar deck e começar',
    description: 'Guias práticos de Pokémon TCG para quem está começando ou quer evoluir: regras, como montar um deck, onde jogar e o calendário da temporada.',
  },
  games: {
    title: 'Jogos de Pokémon: notícias de games, TCG Live e TCG Pocket',
    description: 'Notícias dos jogos de Pokémon para quem acompanha o TCG: lançamentos para Switch, Pokémon TCG Live e TCG Pocket, prêmios e novidades da franquia.',
  },
}
