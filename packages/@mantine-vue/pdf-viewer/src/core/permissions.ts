import type {
  PdfAnnotation,
  PdfDocumentPermissions,
  PdfPermission,
  PdfPermissions,
  PdfUser,
} from '../types'

/** What a restriction of the file takes away. */
const RESTRICTIONS: Partial<Record<PdfPermission, (keyof PdfDocumentPermissions)[]>> = {
  print: ['print'],
  copy: ['copy'],
  export: ['copy'],
  annotate: ['annotate'],
  comment: ['annotate'],
  'annotation:edit': ['annotate'],
  'annotation:delete': ['annotate'],
  // Filling in is part of annotating, unless it is granted on its own.
  fillForms: ['fillForms', 'annotate'],
  designForms: ['modify'],
  organizePages: ['modify', 'assemble'],
  editContent: ['modify'],
  redact: ['modify'],
  sign: ['fillForms', 'modify'],
  protect: ['modify'],
  metadata: ['modify'],
}

const READ_ONLY = new Set<PdfPermission>(['print', 'copy', 'download', 'export', 'open'])

export interface PdfPermissionContext {
  permissions?: PdfPermissions
  readOnly?: boolean

  /** Restrictions of the file, `null` for none. */
  document?: PdfDocumentPermissions | null
}

export function isPermitted(
  permission: PdfPermission,
  { permissions, readOnly, document }: PdfPermissionContext,
  annotation?: PdfAnnotation,
) {
  if (readOnly && !READ_ONLY.has(permission)) {
    return false
  }

  const restrictions = RESTRICTIONS[permission]

  if (document && restrictions && !restrictions.some((name) => document[name])) {
    return false
  }

  if (typeof permissions === 'function') {
    return permissions(permission, annotation) ?? true
  }

  return permissions?.[permission] ?? true
}

/** Permissions for a role. Users may always change what they created with `ownOnly`. */
export function createPdfRolePermissions<TRole extends string>(
  roles: Record<TRole, PdfPermission[] | '*'>,
  getRole: () => TRole,
  options: { ownOnly?: boolean; user?: () => PdfUser | undefined } = {},
): PdfPermissions {
  return (permission, annotation) => {
    const granted = roles[getRole()]
    const isGranted = granted === '*' || !!granted?.includes(permission)

    if (
      isGranted &&
      options.ownOnly &&
      annotation &&
      (permission === 'annotation:edit' || permission === 'annotation:delete')
    ) {
      return annotation.authorId !== undefined && annotation.authorId === options.user?.()?.id
    }

    return isGranted
  }
}
