/**
 * Returns the innermost element on the event path that handles `Escape` on its own:
 * an open popover dropdown that closes on Escape, or a modal dialog. Used so that only the
 * focused layer is dismissed when popovers and modals are nested.
 */
export function getEscapeLayer(event: KeyboardEvent) {
  return event
    .composedPath()
    .find((target): target is Element =>
      (target as Element).matches?.('[data-mantine-escape-popover], [aria-modal="true"]'),
    )
}
