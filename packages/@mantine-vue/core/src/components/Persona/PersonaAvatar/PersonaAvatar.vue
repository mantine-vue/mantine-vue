<script setup lang="ts">
import { computed, useAttrs, useSlots } from 'vue'
import { useProps } from '../../../core'
import { Avatar } from '../../Avatar'
import type { AvatarOwnProps } from '../../Avatar/Avatar.types'
import { getPersonaName } from '../get-persona-name'
import { usePersonaContext } from '../Persona.context'

defineOptions({ name: 'PersonaAvatar', inheritAttrs: false })

const rawProps = withDefaults(
  defineProps<Pick<AvatarOwnProps, 'size' | 'radius' | 'name' | 'color' | 'unstyled' | 'alt'>>(),
  {
    size: undefined,
    radius: undefined,
    name: undefined,
    color: undefined,
    unstyled: undefined,
    alt: undefined,
  },
)

const attrs = useAttrs()
const slots = useSlots()
const props = useProps('PersonaAvatar', null, rawProps)
const ctx = usePersonaContext()

const resolvedName = computed(() => getPersonaName(props.name) ?? ctx.name)
</script>

<template>
  <Avatar
    :size="props.size ?? ctx.size"
    :radius="props.radius ?? ctx.radius"
    :name="resolvedName"
    :color="props.color ?? (resolvedName ? 'initials' : undefined)"
    :unstyled="props.unstyled ?? ctx.unstyled"
    :alt="props.alt ?? ''"
    :aria-hidden="props.alt == null ? true : undefined"
    v-bind="{
      ...attrs,
      ...ctx.getStyles('avatar', { className: attrs.class, style: attrs.style }),
    }"
    ><template v-if="slots.default" #default><slot /></template
  ></Avatar>
</template>
