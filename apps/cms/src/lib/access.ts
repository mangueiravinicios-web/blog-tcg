import type { Access, FieldAccess, PayloadRequest } from 'payload'

export type Role = 'admin' | 'editor' | 'agent'

export const hasRole = (req: PayloadRequest, ...roles: Role[]) => {
  const user = req.user as { roles?: Role[]; collection?: string } | null
  if (!user || user.collection !== 'users') return false
  return (user.roles ?? []).some((r) => roles.includes(r))
}

export const isAdmin: Access = ({ req }) => hasRole(req, 'admin')
export const isStaff: Access = ({ req }) => hasRole(req, 'admin', 'editor')
export const isLoggedIn: Access = ({ req }) => Boolean(req.user)
export const isAdminField: FieldAccess = ({ req }) => hasRole(req, 'admin')

/** Público vê apenas o que está publicado; equipe vê tudo. */
export const publishedOrLoggedIn: Access = ({ req }) => {
  if (req.user) return true
  return { _status: { equals: 'published' } }
}
