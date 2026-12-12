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
  /**
   * Para sites sem feed: lê a página de notícias e pega os links que batem com `link`.
   * A data vem do endereço (/2026/12/) ou do texto perto do link (11/12/2026, 2026.12.11, Dec 8, 2026).
   */
  list?: { url: string; link: RegExp }
}

const TCG = /pok[eé]mon.*(tcg|estampas|cartas?|card)|\btcg\b|booster|baralho|cole[cç][aã]o|expans[aã]o/i

export const SOURCES: Source[] = [
  // Revelações e notícias internacionais (sem feed aberto: lê a página de notícias)
  { id: 'pokebeach', name: 'PokéBeach', home: 'https://www.pokebeach.com', list: { url: 'https://www.pokebeach.com/', link: /^https:\/\/www\.pokebeach\.com\/\d{4}\/\d{2}\/[a-z0-9-]+\/?$/ }, lang: 'en', jobs: ['news', 'japan'], weight: 3 },
  { id: 'pokeguardian', name: 'PokeGuardian', home: 'https://www.pokeguardian.com', list: { url: 'https://www.pokeguardian.com/', link: /^https:\/\/www\.pokeguardian\.com\/\d{5,}_[a-z0-9-]+\/?$/ }, lang: 'en', jobs: ['news', 'japan'], weight: 3 },
  { id: 'pokemon-news', name: 'Pokémon (oficial)', home: 'https://www.pokemon.com/us/news', list: { url: 'https://www.pokemon.com/us/news', link: /^https:\/\/www\.pokemon\.com\/us\/news\/[a-z0-9-]+\/?$/ }, lang: 'en', jobs: ['news'], weight: 3, mustMatch: TCG },
  { id: 'pokemon-card-jp', name: 'Pokémon Card Game (oficial JP)', home: 'https://www.pokemon-card.com/info/', list: { url: 'https://www.pokemon-card.com/info/', link: /^https:\/\/www\.pokemon-card\.com\/info\/\d{6}\.html$/ }, lang: 'ja', jobs: ['japan'], weight: 3 },
  { id: 'pokejungle', name: 'PokéJungle', home: 'https://pokejungle.net', feed: 'https://pokejungle.net/feed/', lang: 'en', jobs: ['news', 'japan'], weight: 2, mustMatch: TCG },
  // Brasil
  { id: 'copag', name: 'Copag (blog Pokémon)', home: 'https://copag.com.br/pokemon/blog', list: { url: 'https://copag.com.br/pokemon/blog', link: /^https:\/\/copag\.com\.br\/pokemon\/blog\/detalhes\/[a-z0-9-]+\/?$/ }, lang: 'pt', jobs: ['news'], weight: 3 },
  { id: 'myp-blog', name: 'Blog MYP Cards', home: 'https://mypcards.com/blog/pokemon', list: { url: 'https://mypcards.com/blog/pokemon', link: /^https:\/\/mypcards\.com\/blog\/\d+\/[^/?#]+$/ }, lang: 'pt', jobs: ['news'], weight: 2 },
  { id: 'bmj', name: 'BMJ TCG', home: 'https://bmjtcg.com.br', lang: 'pt', jobs: ['news'], weight: 2 },
  { id: 'cofre', name: 'Cofre TCG', home: 'https://cofretcg.com.br', list: { url: 'https://cofretcg.com.br/noticias/', link: /^https:\/\/cofretcg\.com\.br\/noticias\/[a-z0-9-]+\/?$/ }, lang: 'pt', jobs: ['news'], weight: 2 },
  { id: 'cardsrealm', name: 'Cards Realm', home: 'https://pokemon.cardsrealm.com/pt-br/', feed: 'https://pokemon.cardsrealm.com/pt-br/feed.rss', lang: 'pt', jobs: ['news'], weight: 1 },
  { id: 'criticalhits', name: 'Critical Hits', home: 'https://criticalhits.com.br', feed: 'https://criticalhits.com.br/feed/', lang: 'pt', jobs: ['news'], weight: 1, mustMatch: TCG },
  { id: 'ovicio', name: 'O Vício', home: 'https://ovicio.com.br', feed: 'https://ovicio.com.br/feed/', lang: 'pt', jobs: ['news'], weight: 1, mustMatch: TCG },
]
