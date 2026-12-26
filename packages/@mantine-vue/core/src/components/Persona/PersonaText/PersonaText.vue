<script lang="ts">
import { Comment, Fragment, Text, type VNode } from 'vue'

const defaultProps = { level: 1 } as const

/** Text of the slot when it renders only text, used as `title` for truncated lines */
function getTextContent(nodes: VNode[]): string | undefined {
  let text = ''

  for (const node of nodes) {
    if (node.type === Comment) {
      continue
    }

    if (node.type === Text) {
      text += String(node.children ?? '')
    } else if (node.type === Fragment && Array.isArray(node.children)) {
      const nested = getTextContent(node.children as VNode[])
      if (nested === undefined) {
        return undefined
      }
      text += nested
    } else {
      return undefined
    }
  }

  return text === '' ? undefined : text
}
</script>

<script setup lang="ts">
import { h, useAttrs } from 'vue'
import { Box, useProps, useReactiveSlots } from '../../../core'
import { usePersonaContext } from '../Persona.context'
import type { PersonaTextOwnProps, PersonaTextSlots } from './PersonaText.types'

defineOptions({ name: 'PersonaText', inheritAttrs: false })

const rawProps = withDefaults(defineProps<PersonaTextOwnProps>(), {
  level: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<PersonaTextSlots>()

const attrs = useAttrs()
const slots = useReactiveSlots()
const props = useProps('PersonaText', defaultProps, rawProps)
const ctx = usePersonaContext()

const renderText = () => {
  const nodes = (slots.default?.() ?? []) as VNode[]

  return h(
    Box,
    {
      mod: [{ level: props.level }, props.mod],
      title: getTextContent(nodes),
      ...attrs,
      ...ctx.getStyles('text', {
        className: attrs.class,
        style: attrs.style,
        classNames: props.classNames,
        styles: props.styles,
      }),
    },
    () => nodes,
  )
}
</script>

<template>
  <component :is="renderText" />
</template>
