import { defineComponent, h, type Component } from 'vue'

/**
 * Renders `component`
 * inside `provider`, forwarding attributes and slots, and keeps the component statics so the
 * shared checks (`extend`, `classes`, `withProps`, `name`) still apply.
 */
export function createContextContainer(
  component: Component,
  provider: Component,
  providerProps: Record<string, any> = {},
) {
  const source = component as any
  const container = defineComponent({
    name: source.name,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(provider, providerProps, () => h(component, attrs, slots))
    },
  }) as any

  container.extend = source.extend
  container.classes = source.classes
  container.withProps = source.withProps
  container.varsResolver = source.varsResolver
  return container
}
