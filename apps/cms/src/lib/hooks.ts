import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import { requestSiteRebuild } from './rebuild'

/** Reconstrói o site quando algo público muda (ignora salvamentos de rascunho). */
export const rebuildOnChange =
  (label: string): CollectionAfterChangeHook =>
  ({ doc, previousDoc, req, context }) => {
    if (context?.skipRebuild) return doc
    const hasDrafts = '_status' in (doc ?? {})
    const wasPublished = previousDoc?._status === 'published'
    const isPublished = doc?._status === 'published'
    if (!hasDrafts || isPublished || wasPublished) {
      requestSiteRebuild(req, `${label}: ${doc?.title ?? doc?.name ?? doc?.id}`)
    }
    return doc
  }

export const rebuildOnDelete =
  (label: string): CollectionAfterDeleteHook =>
  ({ doc, req }) => {
    requestSiteRebuild(req, `${label} removido(a): ${doc?.title ?? doc?.name ?? doc?.id}`)
    return doc
  }
