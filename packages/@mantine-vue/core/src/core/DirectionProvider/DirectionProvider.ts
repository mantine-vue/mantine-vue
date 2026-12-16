import {
  defineComponent,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  type InjectionKey,
  type PropType,
  type Ref,
} from 'vue'

export type Direction = 'ltr' | 'rtl'

export interface DirectionContextValue {
  dir: Ref<Direction>
  setDirection: (dir: Direction) => void
  toggleDirection: () => void
}

export const DirectionContextKey = Symbol('DirectionContext') as InjectionKey<DirectionContextValue>

export function useDirection() {
  return inject(DirectionContextKey, {
    dir: ref<Direction>('ltr'),
    setDirection: () => {},
    toggleDirection: () => {},
  })
}

function readDocumentDirection(): Direction | null {
  if (typeof document === 'undefined') return null
  const direction = document.documentElement.getAttribute('dir')
  return direction === 'rtl' || direction === 'ltr' ? direction : null
}

export const DirectionProvider = defineComponent({
  name: 'DirectionProvider',
  props: {
    /** Direction set as a default value, `ltr` by default */
    initialDirection: { type: String as PropType<Direction>, default: 'ltr' },
    /** Determines whether direction should be updated on mount based on `dir` attribute set on root element (usually html element) @default true */
    detectDirection: { type: Boolean, default: true },
  },
  setup(props, { slots }) {
    const dir = ref(props.initialDirection)
    const setDirection = (value: Direction) => {
      dir.value = value
      if (
        typeof document !== 'undefined' &&
        document.documentElement.getAttribute('dir') !== value
      ) {
        document.documentElement.setAttribute('dir', value)
      }
    }

    let observer: MutationObserver | undefined
    onMounted(() => {
      if (!props.detectDirection) return

      const direction = readDocumentDirection()
      if (direction) dir.value = direction

      observer = new MutationObserver(() => {
        const next = readDocumentDirection()
        if (next && next !== dir.value) dir.value = next
      })
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] })
    })
    onBeforeUnmount(() => observer?.disconnect())

    provide(DirectionContextKey, {
      dir,
      setDirection,
      toggleDirection: () => setDirection(dir.value === 'ltr' ? 'rtl' : 'ltr'),
    })

    return () => slots.default?.()
  },
})
