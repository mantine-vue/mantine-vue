import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, type Component, type PropType } from 'vue'
import { render } from './render'

interface FollowsParentChildrenOptions {
  component: Component
  props?: Record<string, any>
  /** Component that must wrap `component`, such as `Popover` for `Popover.Target` */
  parent?: Component
  parentProps?: Record<string, any>
}

/** Renders `node` built in its own setup, so the slot closes over the probe's reactive props. */
const Probe = defineComponent({
  props: {
    text: { type: String, required: true },
    wrapper: { type: Object as PropType<Component>, required: true },
    wrapperProps: { type: Object as PropType<Record<string, any>>, default: () => ({}) },
  },
  setup(props) {
    return () => {
      const node = h('button', { type: 'button' }, props.text)
      return h(props.wrapper, props.wrapperProps, () => node)
    }
  },
})

/**
 * A component that receives its children through a forwarded slot (containers
 * that measure or wrap children, targets that clone them) must re-render when the parent
 * rebuilds those children.
 */
export function itFollowsParentChildren(
  options: FollowsParentChildrenOptions,
  name = 'follows children built by the parent',
) {
  describe('Vue-specific behavior (slot forwarding)', () => {
    it(name, async () => {
      const text = ref('one')
      const probe = () =>
        h(Probe, { text: text.value, wrapper: options.component, wrapperProps: options.props })
      const { container } = render(() =>
        options.parent ? h(options.parent, options.parentProps ?? {}, () => probe()) : probe(),
      )
      const read = () =>
        Array.from(document.querySelectorAll('button')).map((button) => button.textContent)

      expect(read()).toContain('one')

      text.value = 'two'
      await nextTick()
      await nextTick()

      expect(read()).toContain('two')
      expect(container).toBeTruthy()
    })
  })
}
