<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { Box, useProps } from '../../../core'
import { VisuallyHidden } from '../../VisuallyHidden'
import { usePersonaContext } from '../Persona.context'
import { getPresenceLabel, isPresenceVisible, resolvePresenceAppearance } from '../resolve-presence'
import type { PersonaPresenceOwnProps } from './PersonaPresence.types'

defineOptions({ name: 'PersonaPresence', inheritAttrs: false })

const rawProps = withDefaults(defineProps<PersonaPresenceOwnProps>(), {
  presence: undefined,
  labels: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

const attrs = useAttrs()
const props = useProps('PersonaPresence', null, rawProps)
const themeProps = useProps('PersonaPresence', null, {} as PersonaPresenceOwnProps)
const ctx = usePersonaContext()

const visible = computed(() => isPresenceVisible(props.presence))
const appearance = computed(() =>
  visible.value ? resolvePresenceAppearance(props.presence!) : null,
)
const label = computed(() =>
  visible.value
    ? getPresenceLabel(props.presence!, {
        ...themeProps.labels,
        ...ctx.labels,
        ...rawProps.labels,
      })
    : '',
)
</script>

<template>
  <template v-if="appearance">
    <Box
      component="span"
      aria-hidden="true"
      :mod="[
        {
          status: appearance.status,
          variant: appearance.variant,
          processing: appearance.processing,
        },
        props.mod,
      ]"
      v-bind="{
        ...attrs,
        ...ctx.getStyles('presence', {
          className: attrs.class,
          style: attrs.style,
          classNames: props.classNames,
          styles: props.styles,
        }),
      }"
    >
      <svg
        v-if="appearance.glyph === 'do-not-disturb'"
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect x="3.5" y="7" width="9" height="2" rx="1" fill="currentColor" />
      </svg>
      <svg
        v-else-if="appearance.glyph === 'blocked'"
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M4.5 11.5 11.5 4.5"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
      <svg
        v-else-if="appearance.glyph === 'out-of-office'"
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M6 4.5 10 8 6 11.5"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </Box>
    <VisuallyHidden v-if="label !== ''">{{ label }}</VisuallyHidden>
  </template>
</template>
