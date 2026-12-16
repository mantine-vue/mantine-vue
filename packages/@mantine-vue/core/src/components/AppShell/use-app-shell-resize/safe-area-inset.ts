/** Reads a safe-area inset in px from a custom property on `element`, 0 when unset or unparsable. */
export function getSafeAreaInset(element: Element, variable: string | undefined) {
  if (!variable) {
    return 0
  }

  const value = window.getComputedStyle(element).getPropertyValue(variable)
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}
