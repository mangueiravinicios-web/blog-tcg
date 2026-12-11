/** Slug em português: remove acentos, minúsculas, hífens, máx. 90 caracteres. */
export const toSlug = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !value.trim()) return undefined
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
    .replace(/-+$/g, '')
}

export const slugifyField = ({ valueToSlugify }: { valueToSlugify?: unknown }) => toSlug(valueToSlugify)
