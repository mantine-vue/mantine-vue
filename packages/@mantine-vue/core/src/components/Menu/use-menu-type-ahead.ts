import { onBeforeUnmount, watch } from 'vue'

const RESET_DELAY = 500

interface UseMenuTypeAheadOptions {
  enabled: () => boolean
  opened: () => boolean
}

function getItemText(item: HTMLElement): string {
  const label = item.querySelector<HTMLElement>('[data-menu-item-label]')
  return ((label ?? item).textContent ?? '').trim().toLowerCase()
}

function isRepeatedChar(buffer: string): boolean {
  return buffer.length > 1 && buffer.split('').every((char) => char === buffer[0])
}

/**
 * Type-ahead for a menu dropdown: typed letters focus the next item whose label starts
 * with them. Repeating one letter cycles through the items that start with it.
 */
export function useMenuTypeAhead({ enabled, opened }: UseMenuTypeAheadOptions) {
  let buffer = ''
  let timeoutId: ReturnType<typeof setTimeout> | null = null

  const reset = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId)
      timeoutId = null
    }
    buffer = ''
  }

  watch([opened, enabled], ([isOpened, isEnabled]) => {
    if (!isOpened || !isEnabled) {
      reset()
    }
  })

  onBeforeUnmount(reset)

  return (event: KeyboardEvent, dropdown: HTMLElement | null) => {
    if (!enabled() || event.defaultPrevented) {
      return
    }

    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }

    if (event.key.length !== 1 || event.key === ' ') {
      return
    }

    const target = event.target as HTMLElement | null
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return
    }

    if (!dropdown) {
      return
    }

    const items = Array.from(
      dropdown.querySelectorAll<HTMLElement>('[data-menu-item]:not([data-disabled])'),
    ).filter((item) => item.closest('[data-menu-dropdown]') === dropdown)

    if (items.length === 0) {
      return
    }

    buffer = (buffer + event.key).toLowerCase()

    if (timeoutId !== null) {
      clearTimeout(timeoutId)
    }
    timeoutId = setTimeout(() => {
      buffer = ''
      timeoutId = null
    }, RESET_DELAY)

    const activeElement = document.activeElement as HTMLElement | null
    const currentIndex = activeElement ? items.indexOf(activeElement) : -1

    let match: HTMLElement | null = null

    if (buffer.length === 1 || isRepeatedChar(buffer)) {
      const char = buffer[0]!
      const startIndex = currentIndex + 1
      for (let i = 0; i < items.length; i += 1) {
        const idx = (startIndex + i) % items.length
        if (getItemText(items[idx]!).startsWith(char)) {
          match = items[idx]!
          break
        }
      }
    } else {
      match = items.find((item) => getItemText(item).startsWith(buffer)) ?? null
    }

    if (match) {
      event.preventDefault()
      match.focus()
    }
  }
}
