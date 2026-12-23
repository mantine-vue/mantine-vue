import { expect } from 'vitest'
import { flush } from './render'

function toKebabCase(property: string) {
  return property.startsWith('--')
    ? property
    : property.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`)
}

/** Value as the DOM serializes it, so `'#FEFEFE'` matches `'rgb(254, 254, 254)'`. */
function normalizeStyleValue(property: string, value: string) {
  const probe = document.createElement('div')
  probe.style.setProperty(property, value)
  return probe.style.getPropertyValue(property) || value
}

/**
 * Asserts inline style values. Mantine applies style props,
 * `style` and Styles API `styles` inline; `getComputedStyle` is avoided because its cost grows
 * with every `<style>` element accumulated in the document during a test run.
 */
export function expectStyle(element: Element | null | undefined, styles: Record<string, any>) {
  expect(element).toBeTruthy()

  const actual: Record<string, string> = {}
  const expected: Record<string, string> = {}
  Object.entries(styles).forEach(([key, value]) => {
    const property = toKebabCase(key)
    expected[property] = normalizeStyleValue(property, String(value))
    actual[property] = (element as HTMLElement).style.getPropertyValue(property)
  })
  expect(actual).toEqual(expected)
}

/**
 * Elements whose text content (trimmed) equals `text`, deepest matches only, plus elements whose
 * own text nodes match (`<div>clear<span>x</span></div>` matches `clear`).
 */
export function queryAllByText(text: string | RegExp, root: ParentNode = document.body) {
  const matches = (value: string) =>
    typeof text === 'string' ? value.trim() === text : text.test(value.trim())
  const ownText = (element: Element) =>
    Array.from(element.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join('')

  return Array.from(root.querySelectorAll<HTMLElement>('*')).filter(
    (element) =>
      element.tagName !== 'STYLE' &&
      element.tagName !== 'SCRIPT' &&
      ((matches(element.textContent ?? '') &&
        !Array.from(element.children).some((child) => matches(child.textContent ?? ''))) ||
        (element.children.length > 0 && matches(ownText(element)))),
  )
}

export function queryByText(text: string | RegExp, root: ParentNode = document.body) {
  return queryAllByText(text, root)[0] ?? null
}

export function getByText(text: string | RegExp, root: ParentNode = document.body) {
  const element = queryByText(text, root)
  if (!element) {
    throw new Error(`Unable to find an element with text: ${String(text)}`)
  }
  return element
}

const IMPLICIT_ROLES: Record<string, string> = {
  BUTTON: 'button',
  A: 'link',
  TEXTAREA: 'textbox',
  SELECT: 'combobox',
  UL: 'list',
  OL: 'list',
  LI: 'listitem',
  TABLE: 'table',
  THEAD: 'rowgroup',
  TBODY: 'rowgroup',
  TFOOT: 'rowgroup',
  TR: 'row',
  TH: 'columnheader',
  TD: 'cell',
  NAV: 'navigation',
  DIALOG: 'dialog',
  IMG: 'img',
  H1: 'heading',
  H2: 'heading',
  H3: 'heading',
  H4: 'heading',
  H5: 'heading',
  H6: 'heading',
}

function getImplicitRole(element: Element) {
  if (element.tagName === 'INPUT') {
    const type = (element.getAttribute('type') || 'text').toLowerCase()
    if (type === 'checkbox') return 'checkbox'
    if (type === 'radio') return 'radio'
    if (type === 'range') return 'slider'
    if (type === 'button' || type === 'submit' || type === 'reset') return 'button'
    if (type === 'hidden') return null
    return 'textbox'
  }

  if (element.tagName === 'A' && !element.hasAttribute('href')) {
    return null
  }

  return IMPLICIT_ROLES[element.tagName] ?? null
}

// Only explicit roles and the tags above can match. Keep matches in DOM order.
const roleCandidates = new Map<string, string>()
for (const [tag, role] of Object.entries(IMPLICIT_ROLES)) {
  const selector = roleCandidates.get(role) ?? '[role],input'
  roleCandidates.set(role, selector + ',' + tag.toLowerCase())
}

function isHidden(element: Element, hidden: Map<Element, boolean>): boolean {
  const cached = hidden.get(element)
  if (cached !== undefined) return cached
  const result =
    element.hasAttribute('hidden') ||
    element.getAttribute('aria-hidden') === 'true' ||
    (element as HTMLElement).style?.display === 'none' ||
    (element.parentElement !== null && isHidden(element.parentElement, hidden))
  hidden.set(element, result)
  return result
}

/** Elements with the given explicit or implicit ARIA role. */
export function queryAllByRole(
  role: string,
  options: { name?: string | RegExp; hidden?: boolean } = {},
  root: ParentNode = document.body,
) {
  // Siblings often share all ancestors. Never reuse visibility across DOM updates.
  const hidden = new Map<Element, boolean>()
  const selector = roleCandidates.get(role) ?? '[role],input'
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((element) => {
    const elementRole = element.getAttribute('role') ?? getImplicitRole(element)
    if (elementRole !== role) return false
    if (!options.hidden && isHidden(element, hidden)) return false
    if (options.name !== undefined) {
      const name = (
        element.getAttribute('aria-label') ??
        (element.getAttribute('aria-labelledby')
          ? document.getElementById(element.getAttribute('aria-labelledby')!)?.textContent
          : null) ??
        (element as HTMLInputElement).labels?.[0]?.textContent ??
        element.textContent ??
        ''
      ).trim()
      return typeof options.name === 'string' ? name === options.name : options.name.test(name)
    }
    return true
  })
}

export function getAllByRole(
  role: string,
  options?: { name?: string | RegExp; hidden?: boolean },
  root?: ParentNode,
) {
  const elements = queryAllByRole(role, options, root)
  if (elements.length === 0) {
    throw new Error(`Unable to find an element with role: ${role}`)
  }
  return elements
}

export function getByRole(
  role: string,
  options?: { name?: string | RegExp; hidden?: boolean },
  root?: ParentNode,
) {
  return getAllByRole(role, options, root)[0]
}

/** The `KeyboardEvent.code` of a key on a US layout. */
function getKeyCode(key: string) {
  if (key === ' ') return 'Space'
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`
  if (/^[0-9]$/.test(key)) return `Digit${key}`
  return key.length > 1 ? key : ''
}

/** Low level DOM event dispatch, flushing Vue updates afterwards. */
export const fireEvent = {
  async dispatch(element: Element, event: Event) {
    element.dispatchEvent(event)
    await flush()
  },
  click: (element: Element, init: MouseEventInit = {}) =>
    fireEvent.dispatch(
      element,
      new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }),
    ),
  mouseDown: (element: Element, init: MouseEventInit = {}) =>
    fireEvent.dispatch(element, new MouseEvent('mousedown', { bubbles: true, ...init })),
  mouseUp: (element: Element, init: MouseEventInit = {}) =>
    fireEvent.dispatch(element, new MouseEvent('mouseup', { bubbles: true, ...init })),
  mouseEnter: (element: Element, init: MouseEventInit = {}) =>
    fireEvent.dispatch(element, new MouseEvent('mouseenter', init)),
  mouseLeave: (element: Element, init: MouseEventInit = {}) =>
    fireEvent.dispatch(element, new MouseEvent('mouseleave', init)),
  focus: async (element: Element) => {
    ;(element as HTMLElement).focus()
    await fireEvent.dispatch(element, new FocusEvent('focus'))
    await fireEvent.dispatch(element, new FocusEvent('focusin', { bubbles: true }))
  },
  blur: async (element: Element) => {
    ;(element as HTMLElement).blur()
    await fireEvent.dispatch(element, new FocusEvent('blur'))
    await fireEvent.dispatch(element, new FocusEvent('focusout', { bubbles: true }))
  },
  keyDown: (element: Element, init: KeyboardEventInit) =>
    fireEvent.dispatch(
      element,
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
    ),
  keyUp: (element: Element, init: KeyboardEventInit) =>
    fireEvent.dispatch(
      element,
      new KeyboardEvent('keyup', { bubbles: true, cancelable: true, ...init }),
    ),
  input: async (element: Element, value: string) => {
    ;(element as HTMLInputElement).value = value
    await fireEvent.dispatch(element, new Event('input', { bubbles: true }))
  },
  change: async (element: Element, value?: string) => {
    if (value !== undefined) {
      ;(element as HTMLInputElement).value = value
    }
    await fireEvent.dispatch(element, new Event('change', { bubbles: true }))
  },
}

const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable=""], [contenteditable="true"]'

/** Higher level user interactions that dispatch the events a browser would. */
export const userEvent = {
  async click(element: Element) {
    // Browsers do not dispatch pointer events to disabled controls
    if ((element as HTMLButtonElement).disabled) {
      return
    }
    const mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 })
    await fireEvent.dispatch(element, mouseDown)
    // Like a browser, pressing a non-focusable element (a button label) focuses its closest
    // focusable ancestor unless mousedown was prevented
    const focusTarget = element.matches(FOCUSABLE_SELECTOR)
      ? element
      : mouseDown.defaultPrevented
        ? null
        : element.closest(FOCUSABLE_SELECTOR)
    if (
      (focusTarget as HTMLElement | null)?.focus &&
      !(focusTarget as HTMLButtonElement).disabled
    ) {
      ;(focusTarget as HTMLElement).focus()
    }
    await fireEvent.mouseUp(element)
    await fireEvent.click(element)
  },
  /** Appends `text` to the current value of an input, one `input` event per character. */
  async type(element: Element, text: string) {
    const input = element as HTMLInputElement
    input.focus()
    // Typing does not change read-only or disabled fields
    if (input.readOnly || input.disabled) {
      await flush()
      return
    }
    for (const char of text) {
      input.value = `${input.value}${char}`
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await flush()
    }
  },
  /**
   * Pastes `text`: dispatches a cancelable `paste` event
   * carrying the text as `clipboardData`, then, unless a handler prevented it, appends the text
   * to the input in a single `input` event.
   */
  async paste(element: Element, text: string) {
    const input = element as HTMLInputElement
    input.focus()
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: () => text, types: ['text/plain'] },
    })
    input.dispatchEvent(event)
    if (!event.defaultPrevented && !input.readOnly && !input.disabled) {
      input.value = `${input.value}${text}`
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await flush()
  },
  async clear(element: Element) {
    const input = element as HTMLInputElement
    input.focus()
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
  },
  async keyboard(element: Element, key: string, init: KeyboardEventInit = {}) {
    const code = getKeyCode(key)
    await fireEvent.keyDown(element, { key, code, ...init })
    await fireEvent.keyUp(element, { key, code, ...init })
  },
  async tab() {
    const hidden = new Map<Element, boolean>()
    const focusable = Array.from(
      document.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => !isHidden(element, hidden) && element.getAttribute('tabindex') !== '-1')
    // Tab key events around the focus move let jsdom treat the focus as keyboard focus
    // (`:focus-visible`). The keydown is sent from `body`: jsdom's selector engine ignores
    // a keydown whose target is the element losing focus.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    const index = focusable.indexOf(document.activeElement as HTMLElement)
    if (index === focusable.length - 1) {
      ;(document.activeElement as HTMLElement | null)?.blur()
    } else {
      focusable[index + 1]?.focus()
    }
    ;(document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keyup', { key: 'Tab', bubbles: true }),
    )
    await flush()
  },
}

export function getByPlaceholderText(text: string, root: ParentNode = document.body) {
  const element = root.querySelector<HTMLElement>(`[placeholder=${JSON.stringify(text)}]`)
  if (!element) {
    throw new Error(`Unable to find an element with the placeholder text: ${text}`)
  }
  return element
}

/** Retries `assertion` until it passes or `timeout` ms elapse. */
export async function waitFor<T>(
  assertion: () => T | Promise<T>,
  { timeout = 1000, interval = 10 }: { timeout?: number; interval?: number } = {},
): Promise<T> {
  const start = Date.now()
  for (;;) {
    try {
      return await assertion()
    } catch (error) {
      if (Date.now() - start >= timeout) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, interval))
    }
  }
}

/** Elements labelled by `aria-label` or by an associated `<label>`. */
export function queryAllByLabelText(text: string, root: ParentNode = document.body) {
  const byAria = Array.from(root.querySelectorAll<HTMLElement>('[aria-label]')).filter(
    (element) => element.getAttribute('aria-label') === text,
  )
  const byLabel = Array.from(root.querySelectorAll('label'))
    .filter((label) => label.textContent?.trim() === text)
    .map((label) =>
      label.htmlFor ? document.getElementById(label.htmlFor) : label.querySelector('input'),
    )
    .filter(Boolean) as HTMLElement[]
  return [...byAria, ...byLabel]
}

export function getByLabelText(text: string, root: ParentNode = document.body) {
  const element = queryAllByLabelText(text, root)[0]
  if (!element) {
    throw new Error(`Unable to find an element with the label text: ${text}`)
  }
  return element
}
