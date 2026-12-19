const SPECIAL_PREFIXES = [{ prefix: 'MenuSub', replace: 'Menu.Sub.' }]

/**
 * Docs keys of components that share their name with a component of another package,
 * mapped to their real name. Keep in sync with `COMPONENT_ALIASES` in
 * `scripts/utils/component-aliases.ts`.
 */
export const DOCS_COMPONENT_ALIASES: Record<string, string> = {
  QRCodeExtension: 'QRCode',
}

/** Real component name of a docs key, used for Styles API class names */
export function getSourceComponentName(component: string) {
  return DOCS_COMPONENT_ALIASES[component] ?? component
}

interface GetComponentNameInput {
  component: string
  componentPrefix: string | undefined
}

/**
 * Formats a docgen component key for display. Compound components are shown
 * with dot notation `ButtonGroup` with a `Button` prefix becomes
 * `Button.Group`.
 */
export function getComponentName({ component: docsKey, componentPrefix }: GetComponentNameInput) {
  const component = getSourceComponentName(docsKey)
  const special = SPECIAL_PREFIXES.find(
    (item) => component.startsWith(item.prefix) && component !== item.prefix,
  )

  if (special) {
    return component.replace(special.prefix, special.replace)
  }

  if (!componentPrefix || componentPrefix === component) {
    return component
  }

  return `${componentPrefix}.${component.replace(componentPrefix, '')}`
}
