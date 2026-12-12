import { redirect } from 'next/navigation'
import { importPost } from '@/lib/importPost'
import { parseMarkdownFile } from '@/lib/parseMarkdownFile'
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

async function enviar(formData: FormData) {
  'use server'
  const { payload, req } = await requireUser('/colar')
  const md = String(formData.get('md') ?? '')
  const leadId = String(formData.get('lead') ?? '').trim()
  let target = '/colar?'
  try {
    const input = parseMarkdownFile(md)
    const res = await importPost(payload, req, input, 'agente')
    if (!res.ok) {
      target += `erro=${encodeURIComponent(res.error)}`
    } else {
      if (leadId) {
        await payload.update({ collection: 'leads', id: leadId, req, data: { status: 'rascunho', post: res.id } as any }).catch(() => null)
      }
      const foto = formData.get('foto')
      if (foto instanceof File && foto.size > 0) {
        if (!foto.type.startsWith('image/')) throw new Error('O arquivo de imagem precisa ser JPG, PNG ou WebP.')
        if (foto.size > 5 * 1024 * 1024) throw new Error('A imagem passa de 5 MB. Reduza a foto e envie de novo.')
        const alt = String(formData.get('fotoAlt') ?? '').trim() || input.title
        const credit = String(formData.get('fotoCredito') ?? '').trim() || undefined
        const media = await payload.create({
          collection: 'media',
          req,
          data: { alt, credit } as any,
          file: { data: Buffer.from(await foto.arrayBuffer()), mimetype: foto.type, name: foto.name || 'capa.jpg', size: foto.size },
        })
        // Só a capa: o agente não ganha outras permissões de edição no post.
        await payload.update({ collection: 'posts', id: res.id, data: { heroImage: media.id } as any, overrideAccess: true })
      }
      target += `ok=${encodeURIComponent(res.status)}&id=${res.id}&titulo=${encodeURIComponent(input.title)}`
      if (res.imageWarning) target += `&imagem=${encodeURIComponent(res.imageWarning)}`
    }
  } catch (e) {
    target += `erro=${encodeURIComponent((e as Error).message)}`
  }
  redirect(target)
}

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
        <p className="ok">
          {sp.ok === 'created' ? 'Rascunho criado' : 'Este rascunho já existia'}: <a href={`/admin/collections/posts/${sp.id}`}>{sp.titulo}</a>
        </p>
      )}
      {sp.imagem && <p className="err">{sp.imagem}</p>}
      {sp.erro && <p className="err">Não foi possível importar: {sp.erro}</p>}
      <form action={enviar}>
        <label htmlFor="lead">ID da pauta (opcional — marca a pauta como "virou rascunho")</label>
        <input id="lead" name="lead" defaultValue={sp.lead ?? ''} inputMode="numeric" />
        <label htmlFor="md">Post em markdown</label>
        <textarea id="md" name="md" required placeholder={EXAMPLE} />
        <label htmlFor="foto">Imagem de capa (opcional — foto da caixa ou imagem oficial, até 5 MB)</label>
        <input id="foto" name="foto" type="file" accept="image/jpeg,image/png,image/webp" />
        <label htmlFor="fotoAlt">Descrição da imagem</label>
        <input id="fotoAlt" name="fotoAlt" placeholder="Ex.: Caixa do Baralho Batalha de Liga Mega Greninja ex" />
        <label htmlFor="fotoCredito">Crédito da imagem</label>
        <input id="fotoCredito" name="fotoCredito" placeholder="Ex.: Divulgação/The Pokémon Company ou Foto: Vini Mangueira" />
        <button type="submit">Enviar para revisão</button>
      </form>
      <p className="sub" style={{ marginTop: 24 }}>
        Campos aceitos: os mesmos da API (title, seoTitle, dek, category, format, tags, sources, isRumor, faq, priceTable, whereToBuy,
        verdict, topCut, heroImage, agentNotes). A imagem enviada aqui vira a capa do post e substitui a busca automática. Marcadores <code>{'{{priceTable}}'}</code>, <code>{'{{verdict}}'}</code>,{' '}
        <code>{'{{topCut}}'}</code> e <code>{'{{whereToBuy}}'}</code> posicionam os blocos.
      </p>
    </>
  )
}
