/**
 * Components that share their name with another component in a different package.
 * Docs tooling keys the aliased one by `alias` so both can be documented: docgen
 * stores its props under `alias`, and the Styles API validator reads its sources
 * only from `directory` (and the original name's sources from everywhere else).
 * Keep in sync with `DOCS_COMPONENT_ALIASES` in
 * `apps/mantine.dev/src/components/PropsTable/get-component-name.ts`.
 */
export const COMPONENT_ALIASES: { alias: string; component: string; directory: string }[] = [
  // `@mantine-vue/qr-code` extension, documented on `/x/qr-code`; `QRCode` is the `@mantine-vue/core` component
  { alias: 'QRCodeExtension', component: 'QRCode', directory: 'packages/@mantine-vue/qr-code/' },
]

function normalize(filePath: string) {
  return filePath.replace(/\\/g, '/')
}

/** Docs key of a component declared in `filePath`. */
export function getComponentAlias(component: string, filePath: string) {
  const file = normalize(filePath)
  const alias = COMPONENT_ALIASES.find(
    (item) => item.component === component && file.includes(item.directory),
  )
  return alias ? alias.alias : component
}

/** Whether a source file belongs to the component documented under `docsKey`. */
export function isComponentSourceFile(docsKey: string, filePath: string) {
  const file = normalize(filePath)
  const alias = COMPONENT_ALIASES.find((item) => item.alias === docsKey)

  if (alias) {
    return file.includes(alias.directory)
  }

  return !COMPONENT_ALIASES.some(
    (item) => item.component === docsKey && file.includes(item.directory),
  )
}

/** Component name used in source files for a docs key. */
export function getSourceComponentName(docsKey: string) {
  return COMPONENT_ALIASES.find((item) => item.alias === docsKey)?.component ?? docsKey
}
