import { requireUser } from '../session'

export const dynamic = 'force-dynamic'

const EXAMPLE = `---
title: "Título forte com a palavra-chave no começo"
seoTitle: "Versão com até 60 caracteres"
dek: "Linha fina: a resposta direta em 1 ou 2 frases."
category: lancamentos
format: lancamento
isRumor: false
tags: ["Megaevolução — Punhos Fluidos", {name: "Mega Lucario ex", kind: pokemon}]
sources:
  - {name: "PokéBeach", url: "https://…", language: en}
verdict:
  - {audience: Jogador, rating: depende, text: "…"}
agentNotes: "O que o revisor precisa conferir"
---
Primeiro parágrafo…

## Intertítulo

Texto…

{{verdict}}
`

export default async function Colar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user } = await requireUser('/colar')
  const sp = await searchParams
  return (
    <>
      <h1>Colar rascunho</h1>
      <p className="sub">
        Cole um post em markdown com o cabeçalho (frontmatter) abaixo. Ele entra no painel como <strong>Em revisão</strong>. Logado como{' '}
        {(user as any).name ?? user.email}.
      </p>
      {sp.ok && (
        <p className="ok" role="status" id="resultado">
          {sp.ok === 'created' ? 'Rascunho criado' : sp.ok === 'updated' ? 'Rascunho atualizado' : 'Nada alterado'} — post{' '}
          <strong id="post-id">{sp.id}</strong>: {sp.titulo}
        </p>
      )}
      {sp.aviso && <p className="err">{sp.aviso}</p>}
      {sp.imagem && <p className="err">{sp.imagem}</p>}
      {sp.erro && <p className="err" role="alert" id="resultado">Não foi possível importar: {sp.erro}</p>}
      <form action="/colar/enviar" method="post" encType="multipart/form-data">
        <label htmlFor="lead">ID da pauta (opcional — liga o post à pauta; mandar de novo com o mesmo ID atualiza o post)</label>
        <input id="lead" name="lead" defaultValue={sp.lead ?? ''} inputMode="numeric" />
        <label htmlFor="md">Post em markdown</label>
        <textarea id="md" name="md" required placeholder={EXAMPLE} />
        <label htmlFor="foto">Imagem de capa (opcional — foto da caixa ou imagem oficial, até 5 MB)</label>
        <input id="foto" name="foto" type="file" accept="image/jpeg,image/png,image/webp" />
        <label htmlFor="fotoUrl">…ou link da imagem (JPG, PNG ou WebP, até 5 MB — o painel baixa)</label>
        <input id="fotoUrl" name="fotoUrl" type="url" placeholder="https://…/imagem-oficial.png" />
        <label htmlFor="fotoAlt">Descrição da imagem</label>
        <input id="fotoAlt" name="fotoAlt" placeholder="Ex.: Caixa do Baralho Batalha de Liga Mega Greninja ex" />
        <label htmlFor="fotoCredito">Crédito da imagem</label>
        <input id="fotoCredito" name="fotoCredito" placeholder="Ex.: Divulgação/The Pokémon Company ou Foto: Vini Mangueira" />
        <button type="submit">Enviar para revisão</button>
      </form>
      <p className="sub" style={{ marginTop: 24 }}>
        Campos aceitos: os mesmos da API (title, seoTitle, dek, category, format, tags, sources, isRumor, faq, priceTable, whereToBuy,
        verdict, topCut, heroImage, heroImageUrl, agentNotes). A foto ou o link enviados aqui viram a capa e substituem a busca automática; se o link falhar, o rascunho entra sem capa e o aviso vai para as notas do revisor. Marcadores <code>{'{{priceTable}}'}</code>, <code>{'{{verdict}}'}</code>,{' '}
        <code>{'{{topCut}}'}</code> e <code>{'{{whereToBuy}}'}</code> posicionam os blocos (cada um sozinho numa linha, com linha em branco antes e depois).
      </p>
      <p className="sub">
        <strong>Imagem de carta no texto:</strong> uma linha sozinha (com linha em branco antes e depois) no formato <code>{'[[carta: Mega Gengar ex 056/094]]'}</code>.
        Aceita nome em inglês (<code>{'[[carta: Mega Gengar ex]]'}</code>), nome + número (<code>{'[[carta: Mega Gengar ex 56]]'}</code>) ou SET NÚMERO
        (<code>{'[[carta: PFL 56]]'}</code>). O painel baixa a imagem oficial e põe a legenda com o nome em português e a coleção. Carta não encontrada não vira texto:
        a linha some e a resposta do envio lista quais cartas faltaram. Imagem em markdown (<code>{'![...](url)'}</code>) ou HTML não é aceita no corpo.
      </p>
    </>
  )
}
