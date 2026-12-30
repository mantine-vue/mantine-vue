import { describe, expect, it, vi } from 'vitest'
import {
  computed,
  defineComponent,
  h,
  inject,
  nextTick,
  provide,
  ref,
  useSlots,
  type Slots,
} from 'vue'
import { mount } from '@vue/test-utils'
import { useReactiveSlots } from '../use-reactive-slots'

/** Mounts `component` with slots rebuilt from `getSlots` on every parent render. */
function mountWithSlots(component: any, getSlots: () => Record<string, any>) {
  return mount(defineComponent({ setup: () => () => h(component, null, getSlots()) }))
}

describe('@mantine-vue/core/use-reactive-slots', () => {
  it('invalidates computed values when a slot is added, replaced and removed', async () => {
    const text = ref<string | null>(null)
    const Component = defineComponent({
      setup() {
        const slots = useReactiveSlots()
        const content = computed(() => slots.section?.() ?? 'fallback')
        return () => h('div', content.value as any)
      },
    })
    const wrapper = mountWithSlots(Component, () => {
      const value = text.value
      return value === null ? {} : { section: () => value }
    })

    expect(wrapper.text()).toBe('fallback')
    text.value = 'one'
    await nextTick()
    expect(wrapper.text()).toBe('one')
    text.value = 'two'
    await nextTick()
    expect(wrapper.text()).toBe('two')
    text.value = null
    await nextTick()
    expect(wrapper.text()).toBe('fallback')
  })

  it('updates context consumers and nested functional components', async () => {
    const visible = ref(false)
    const key = Symbol('slots')
    const Consumer = defineComponent({
      setup() {
        const slots = inject<Slots>(key)!
        return () => h('i', slots.section ? 'consumer' : '')
      },
    })
    const Component = defineComponent({
      setup() {
        const slots = useReactiveSlots()
        provide(key, slots)
        const Nested = () => h('b', slots.section ? 'nested' : '')
        return () => h('div', [h(Consumer), h(Nested)])
      },
    })
    const wrapper = mountWithSlots(Component, () => (visible.value ? { section: () => 'x' } : {}))

    expect(wrapper.text()).toBe('')
    visible.value = true
    await nextTick()
    expect(wrapper.text()).toBe('consumernested')
    visible.value = false
    await nextTick()
    expect(wrapper.text()).toBe('')
  })

  it('tracks slot names', async () => {
    const visible = ref(false)
    const Component = defineComponent({
      setup() {
        const slots = useReactiveSlots()
        const names = computed(() => Object.keys(slots).join())
        const hasSecond = computed(() => 'second' in slots)
        return () => h('div', `${names.value} ${hasSecond.value}`)
      },
    })
    const wrapper = mountWithSlots(Component, () => ({
      first: () => 'x',
      ...(visible.value ? { second: () => 'x' } : {}),
    }))

    expect(wrapper.text()).toBe('first false')
    visible.value = true
    await nextTick()
    expect(wrapper.text()).toBe('first,second true')
  })

  it('renders once per update and keeps computed values cached while slots are the same', async () => {
    const visible = ref(false)
    const own = ref(0)
    const onRender = vi.fn()
    const onCompute = vi.fn()
    const Component = defineComponent({
      setup() {
        const slots = useReactiveSlots()
        const content = computed(() => {
          onCompute()
          return slots.section?.()
        })
        return () => {
          onRender()
          return h('div', [own.value, content.value])
        }
      },
    })
    mountWithSlots(Component, () => (visible.value ? { section: () => 'x' } : {}))

    expect(onRender).toHaveBeenCalledTimes(1)
    visible.value = true
    await nextTick()
    await nextTick()
    expect(onRender).toHaveBeenCalledTimes(2)
    expect(onCompute).toHaveBeenCalledTimes(2)

    own.value += 1
    await nextTick()
    expect(onRender).toHaveBeenCalledTimes(3)
    expect(onCompute).toHaveBeenCalledTimes(2)
  })

  it('can be passed on as the slots of another component', async () => {
    const visible = ref(false)
    const Inner = defineComponent({
      setup() {
        const slots = useSlots()
        return () => h('div', slots.section?.())
      },
    })
    const Component = defineComponent({
      setup() {
        const slots = useReactiveSlots()
        const Nested = () => h(Inner, null, slots)
        return () => h(Nested)
      },
    })
    const wrapper = mountWithSlots(Component, () => (visible.value ? { section: () => 'x' } : {}))

    visible.value = true
    await nextTick()
    expect(wrapper.text()).toBe('x')
    visible.value = false
    await nextTick()
    expect(wrapper.text()).toBe('')
  })
})
