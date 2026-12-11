/**
 * Fontes monitoradas (seção 8 do brief). `feed` é tentado primeiro; se falhar,
 * o agente procura o <link rel="alternate" type="application/rss+xml"> na `home`.
 * Rode `pnpm --filter agents check-sources` para ver quais respondem.
 */
export type Source = {
  id: string
  name: string
  home: string
  feed?: string
  lang: 'pt' | 'en' | 'ja'
  jobs: ('news' | 'japan')[]
  /** Peso na triagem: fontes oficiais e de revelação têm prioridade */
  weight: 1 | 2 | 3
  /** Só itens cujo título/categoria batem com isto (fontes generalistas) */
  mustMatch?: RegExp
}

const TCG = /pok[eé]mon.*(tcg|estampas|cartas?|card)|\btcg\b|booster|baralho|cole[cç][aã]o|expans[aã]o/i

export const SOURCES: Source[] = [
  // Revelações e notícias internacionais
  { id: 'pokebeach', name: 'PokéBeach', home: 'https://www.pokebeach.com', feed: 'https://www.pokebeach.com/feed', lang: 'en', jobs: ['news', 'japan'], weight: 3 },
  { id: 'pokeguardian', name: 'PokeGuardian', home: 'https://www.pokeguardian.com', lang: 'en', jobs: ['news', 'japan'], weight: 3 },
  { id: 'serebii', name: 'Serebii', home: 'https://www.serebii.net', feed: 'https://www.serebii.net/index.rss', lang: 'en', jobs: ['news'], weight: 2, mustMatch: TCG },
  { id: 'pokemon-press', name: 'Pokémon (oficial)', home: 'https://press.pokemon.com', lang: 'en', jobs: ['news'], weight: 3, mustMatch: TCG },
  { id: 'pokemon-card-jp', name: 'Pokémon Card Game (oficial JP)', home: 'https://www.pokemon-card.com/info/', lang: 'ja', jobs: ['japan'], weight: 3 },
  // Brasil
  { id: 'copag', name: 'Copag', home: 'https://www.copag.com.br/blog', lang: 'pt', jobs: ['news'], weight: 3, mustMatch: TCG },
  { id: 'myp-blog', name: 'Blog MYP Cards', home: 'https://mypcards.com/blog', lang: 'pt', jobs: ['news'], weight: 2 },
  { id: 'bmj', name: 'BMJ TCG', home: 'https://bmjtcg.com.br', lang: 'pt', jobs: ['news'], weight: 2 },
  { id: 'cofre', name: 'Cofre TCG', home: 'https://cofretcg.com.br', lang: 'pt', jobs: ['news'], weight: 2 },
  { id: 'criticalhits', name: 'Critical Hits', home: 'https://criticalhits.com.br', feed: 'https://criticalhits.com.br/feed/', lang: 'pt', jobs: ['news'], weight: 1, mustMatch: TCG },
  { id: 'ovicio', name: 'O Vício', home: 'https://ovicio.com.br', feed: 'https://ovicio.com.br/feed/', lang: 'pt', jobs: ['news'], weight: 1, mustMatch: TCG },
]
