export interface XmlElement {
  /** Name without a namespace prefix. */
  name: string
  attributes: Record<string, string>
  children: XmlElement[]
  text: string
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, name: string) => {
    if (name.startsWith('#')) {
      const code =
        name[1].toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : +name.slice(1)

      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    }

    return ENTITIES[name] ?? match
  })

/** Characters that XML 1.0 does not allow, not even escaped. */
// oxlint-disable-next-line no-control-regex
const INVALID = /[\0-\x08\x0B\f\x0E-\x1F\uFFFE\uFFFF]/g

export const escapeXml = (value: unknown) =>
  String(value)
    .replace(INVALID, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const localName = (name: string) => name.slice(name.indexOf(':') + 1)

/**
 * Reads the XML of office documents, also where there is no `DOMParser`.
 *
 * Document types are skipped, so entities of a file can neither expand nor load anything.
 */
export function parseXml(source: string): XmlElement {
  const root: XmlElement = { name: '', attributes: {}, children: [], text: '' }
  const stack = [root]
  const pattern =
    /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^[>]|\[[^\]]*\])*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=>/]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/gi

  for (const match of source.matchAll(pattern)) {
    const [, cdata, closing, opening, attributes, selfClosing, text] = match
    const current = stack.at(-1)!

    if (cdata !== undefined) {
      current.text += cdata
    } else if (text !== undefined) {
      current.text += decode(text)
    } else if (closing !== undefined) {
      if (stack.length === 1 || localName(closing) !== current.name) {
        throw new Error(`Unexpected </${closing}>`)
      }

      stack.pop()
    } else if (opening !== undefined) {
      const element: XmlElement = {
        name: localName(opening),
        attributes: Object.fromEntries(
          [...attributes.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(
            ([, name, double, single]) => [name, decode(double ?? single)],
          ),
        ),
        children: [],
        text: '',
      }

      current.children.push(element)

      if (!selfClosing) {
        stack.push(element)
      }
    }
  }

  if (stack.length !== 1 || root.children.length !== 1) {
    throw new Error('The file is not valid XML')
  }

  return root.children[0]
}

export const findChildren = (element: XmlElement | undefined, name: string) =>
  element?.children.filter((child) => child.name === name) ?? []

export const findChild = (element: XmlElement | undefined, name: string) =>
  element?.children.find((child) => child.name === name)

/** Trimmed text of a child, `undefined` when it is missing or empty. */
export const childText = (element: XmlElement | undefined, name: string) =>
  findChild(element, name)?.text.trim() || undefined
