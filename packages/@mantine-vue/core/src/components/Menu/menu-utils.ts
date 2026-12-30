import { nextTick } from 'vue'

/** A cloned child may already carry an array of handlers for the same event. */
export function call(handler: any, event: Event) {
  if (Array.isArray(handler)) {
    handler.forEach((fn) => fn?.(event))
  } else {
    handler?.(event)
  }
}

/** `data-disabled` items stay focusable, only items with the `disabled` attribute are skipped. */
const FOCUSABLE_MENU_ITEM = '[data-menu-item]:not(:disabled):not([disabled])'

/** `data-disabled` can be passed as a bare attribute */
export function isDataDisabled(attrs: Record<string, any>) {
  return attrs['data-disabled'] != null && attrs['data-disabled'] !== false
}

/**
 * Enabled items of one dropdown.
 *
 * The `closest` check matters: a submenu dropdown is rendered inside its parent, so a
 * plain `querySelectorAll` would return the child menu's items as well.
 */
export function menuItems(
  root: Element | null,
  selector = '[data-menu-item]:not([data-disabled])',
) {
  return Array.from(root?.querySelectorAll<HTMLElement>(selector) ?? []).filter(
    (node) => node.closest('[data-menu-dropdown]') === root,
  )
}

/** Items that can receive focus with the arrow keys, includes `data-disabled` items. */
export function focusableMenuItems(root: Element | null) {
  return menuItems(root, FOCUSABLE_MENU_ITEM)
}

export function clearActive(root: Element | null) {
  root
    ?.querySelectorAll<HTMLElement>('[data-menu-active]')
    .forEach(
      (node) =>
        node.closest('[data-menu-dropdown]') === root && node.removeAttribute('data-menu-active'),
    )
}

/**
 * Marks an item as active without focusing it. Used while a search field has focus: the
 * highlight has to move without the field losing the caret.
 */
export function setActive(item: HTMLElement | null, root: Element | null) {
  clearActive(root)

  if (item) {
    item.setAttribute('data-menu-active', 'true')
    item.scrollIntoView?.({ block: 'nearest' })
  }
}

export function getActiveIndex(items: HTMLElement[]) {
  return items.findIndex((item) => item.hasAttribute('data-menu-active'))
}

/**
 * Moves focus by `delta`, wrapping around when `loop` is set and clamping otherwise.
 * Focuses the first item when none of them is focused yet.
 */
export function focusAt(
  root: Element | null,
  current: HTMLElement | null,
  delta: number,
  loop: boolean,
) {
  const items = focusableMenuItems(root)

  if (!items.length) {
    return
  }

  const currentIndex = current ? items.indexOf(current) : -1
  let index = currentIndex === -1 ? 0 : currentIndex + delta

  if (loop) {
    index = (index + items.length) % items.length
  } else {
    index = Math.max(0, Math.min(items.length - 1, index))
  }

  items[index]?.focus()
}

/**
 * Focuses the first item of the submenu a target controls.
 *
 * The dropdown may not exist yet when the submenu has only just been opened, so the
 * lookup is retried once after a short delay.
 */
export function focusFirstSubItem(button: HTMLElement) {
  const find = () => {
    const controls = button.getAttribute('aria-controls')
    const dropdown = controls ? document.getElementById(controls) : null
    const item = dropdown?.querySelector<HTMLElement>(FOCUSABLE_MENU_ITEM)

    if (item) {
      item.focus({ preventScroll: true })
      return true
    }

    return false
  }

  nextTick(() => {
    if (!find()) {
      setTimeout(find, 20)
    }
  })
}
