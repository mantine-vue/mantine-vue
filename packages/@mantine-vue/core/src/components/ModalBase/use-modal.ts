import { computed, ref } from 'vue'
import { useFocusReturn, useId, useWindowEvent } from '@mantine-vue/hooks'
import { getEscapeLayer } from '../../utils/get-escape-layer'

export function useModal(input: {
  id?: string
  opened: () => boolean
  onClose: () => void
  trapFocus: () => boolean
  closeOnEscape: () => boolean
  returnFocus: () => boolean
  handledEscapeEvents?: WeakSet<KeyboardEvent>
}) {
  const id = useId(input.id)
  const titleMounted = ref(false)
  const bodyMounted = ref(false)
  useWindowEvent(
    'keydown',
    (event) => {
      // An open popover dropdown closer to the focused element handles Escape itself.
      const stopped =
        (event.target as Element | null)?.getAttribute?.('data-mantine-stop-propagation') ===
          'true' || !!getEscapeLayer(event)?.hasAttribute('data-mantine-escape-popover')
      if (
        event.key === 'Escape' &&
        !event.isComposing &&
        input.opened() &&
        input.closeOnEscape() &&
        !input.handledEscapeEvents?.has(event) &&
        !stopped
      ) {
        input.handledEscapeEvents?.add(event)
        input.onClose()
      }
    },
    { capture: true },
  )
  useFocusReturn({
    opened: input.opened,
    shouldReturnFocus: () => input.trapFocus() && input.returnFocus(),
  })
  return { id: computed(() => id.value), titleMounted, bodyMounted }
}
