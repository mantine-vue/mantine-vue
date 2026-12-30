<script lang="ts">
import { Comment, Fragment, isVNode, Text, type VNode } from 'vue'
import type { MantineRadius, MantineTheme } from '../../core'
import { createVarsResolver, getSize } from '../../core'
import type { AvatarProps } from '../Avatar'

const defaultProps = {
  size: 'md',
  presence: 'none',
  textPosition: 'after',
  textAlignment: 'start',
  presenceOnly: false,
} as const

const AVATAR_SIZES: Record<string, number> = { xs: 16, sm: 26, md: 38, lg: 56, xl: 84 }

function toPx(value: unknown): number | null {
  if (typeof value === 'number') {
    return value
  }

  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()

  if (trimmed.endsWith('%')) {
    return Infinity
  }

  const px = trimmed.match(/^(\d*\.?\d+)(px)?$/)
  if (px) {
    return parseFloat(px[1])
  }

  const rem = trimmed.match(/^(?:calc\()?(\d*\.?\d+)rem(?:\s*\*\s*var\(--mantine-scale\)\))?$/)
  return rem ? parseFloat(rem[1]) * 16 : null
}

function isRoundRadius(theme: MantineTheme, radius: MantineRadius | undefined, size: unknown) {
  if (radius === undefined) {
    return true
  }

  const radiusPx = toPx(
    typeof radius === 'string' && Object.hasOwn(theme.radius, radius)
      ? theme.radius[radius as keyof typeof theme.radius]
      : radius,
  )
  const sizePx =
    typeof size === 'string' && Object.hasOwn(AVATAR_SIZES, size) ? AVATAR_SIZES[size] : toPx(size)

  return radiusPx === null || sizePx === null || radiusPx >= sizePx / 2
}

function isAvatarProps(value: unknown): value is AvatarProps {
  return value != null && typeof value === 'object' && !Array.isArray(value) && !isVNode(value)
}

function isEmptyNode(node: unknown) {
  return node == null || typeof node === 'boolean' || node === ''
}

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((theme, { size, radius, avatar }, ctx) => {
  const avatarProps = !ctx.hasChildren && isAvatarProps(avatar) ? avatar : null
  const avatarRadius = avatarProps?.radius ?? radius
  const avatarSize = avatarProps?.size ?? size

  return {
    root: {
      '--persona-gap': getSize(size, 'persona-gap'),
      '--persona-presence-size': getSize(size, 'persona-presence-size'),
      '--persona-primary-fz': getSize(size, 'persona-primary-fz'),
      '--persona-secondary-fz': getSize(size, 'persona-secondary-fz'),
      '--persona-presence-offset': isRoundRadius(theme, avatarRadius, avatarSize)
        ? undefined
        : '0px',
    },
    presence: {
      '--persona-presence-color': undefined,
      '--persona-presence-ring-color': undefined,
    },
  }
})

const PART_NAMES = ['PersonaAvatar', 'PersonaPresence', 'PersonaText']

function getComponentName(node: VNode) {
  return typeof node.type === 'object' || typeof node.type === 'function'
    ? (node.type as { name?: string }).name
    : undefined
}

function isPersonaPart(node: VNode, name: string) {
  return getComponentName(node) === name
}

/** Default slot content of a wrapper component, when it renders exactly one node */
function getSingleSlotChild(node: VNode): VNode | null {
  const children = node.children as Record<string, unknown> | null
  const slot = children && !Array.isArray(children) ? children.default : null

  if (typeof slot !== 'function') {
    return null
  }

  const nodes = flatten((slot as () => unknown)())
  return nodes.length === 1 ? nodes[0] : null
}

/**
 * A part is found directly or inside a single-child wrapper component (for example a `Tooltip`),
 * never inside host elements or other `Persona` parts.
 */
function containsPersonaPart(node: VNode, name: string): boolean {
  if (isPersonaPart(node, name)) {
    return true
  }

  const componentName = getComponentName(node)
  if (!componentName || PART_NAMES.includes(componentName)) {
    return false
  }

  const child = getSingleSlotChild(node)
  return child ? containsPersonaPart(child, name) : false
}

function flatten(nodes: unknown): VNode[] {
  const list = Array.isArray(nodes) ? nodes : [nodes]
  return list.flatMap((node) => {
    if (!isVNode(node)) {
      return isEmptyNode(node) ? [] : [node as any]
    }

    if (node.type === Fragment) {
      return flatten(node.children)
    }

    if (node.type === Comment || (node.type === Text && node.children === '')) {
      return []
    }

    return [node]
  })
}

interface PersonaParts {
  avatar: VNode | null
  presence: VNode | null
  body: VNode[]
}

function collectPersonaParts(nodes: unknown): PersonaParts {
  const parts: PersonaParts = { avatar: null, presence: null, body: [] }

  flatten(nodes).forEach((node) => {
    if (isVNode(node) && containsPersonaPart(node, 'PersonaAvatar')) {
      parts.avatar = node
    } else if (isVNode(node) && containsPersonaPart(node, 'PersonaPresence')) {
      parts.presence = node
    } else {
      parts.body.push(node)
    }
  })

  return parts
}

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { h, ref, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useReactiveSlots, useStyles, toMountableNode } from '../../core'
import { getPersonaName } from './get-persona-name'
import { providePersonaContext } from './Persona.context'
import { PersonaAvatar } from './PersonaAvatar/PersonaAvatar'
import { PersonaPresence } from './PersonaPresence/PersonaPresence'
import { PersonaText } from './PersonaText/PersonaText'
import type { PersonaTextLevel } from './PersonaText/PersonaText.types'
import type { PersonaOwnProps, PersonaSlots } from './Persona.types'
import { isPresenceVisible } from './resolve-presence'
import classes from './Persona.module.css'

defineOptions({ name: 'Persona', inheritAttrs: false })

const rawProps = withDefaults(defineProps<PersonaOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  component: 'div',
  name: undefined,
  secondaryText: undefined,
  tertiaryText: undefined,
  quaternaryText: undefined,
  avatar: undefined,
  presence: undefined,
  labels: undefined,
  presenceOnly: undefined,
  size: undefined,
  textPosition: undefined,
  textAlignment: undefined,
  radius: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<PersonaSlots>()

const attrs = useAttrs()
const slots = useReactiveSlots()
const props = useProps('Persona', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'Persona',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  varsResolver,
  unstyled: props.unstyled,
  stylesCtx: {
    get hasChildren() {
      return !!slots.default
    },
  },
})

providePersonaContext({
  getStyles,
  get size() {
    return props.size
  },
  get radius() {
    return props.radius
  },
  get name() {
    return getPersonaName(props.name)
  },
  get unstyled() {
    return props.unstyled
  },
  get labels() {
    return props.labels
  },
})

const renderContent = (content: unknown) =>
  isVNode(content) ? toMountableNode(content) : String(content as string | number)

const renderPersona = () => {
  const parts = slots.default ? collectPersonaParts(slots.default()) : null
  const resolvedName = getPersonaName(props.name)

  let avatarNode: unknown = null
  if (!props.presenceOnly) {
    if (parts) {
      avatarNode = parts.avatar
    } else if (slots.avatar) {
      avatarNode = slots.avatar()
    } else if (isAvatarProps(props.avatar)) {
      avatarNode = h(PersonaAvatar, props.avatar as any)
    } else if (!isEmptyNode(props.avatar)) {
      avatarNode = renderContent(props.avatar)
    } else {
      avatarNode = h(PersonaAvatar)
    }
  }

  const presenceNode = parts
    ? parts.presence
    : isPresenceVisible(props.presence)
      ? h(PersonaPresence, { presence: props.presence })
      : null

  const bodyContent = parts
    ? parts.body
    : [resolvedName, props.secondaryText, props.tertiaryText, props.quaternaryText]
        .map((line, index) =>
          isEmptyNode(line)
            ? null
            : h(PersonaText, { key: index, level: (index + 1) as PersonaTextLevel }, () =>
                renderContent(line),
              ),
        )
        .filter(Boolean)

  return h(
    Box,
    {
      rootRef: setRootRef,
      ...attrs,
      ...getStyles('root', { focusable: true }),
      component: props.component,
      type: props.component === 'button' ? 'button' : undefined,
      mod: [
        {
          'text-position': props.textPosition,
          'text-alignment': props.textAlignment,
          'presence-only': props.presenceOnly,
        },
        props.mod,
      ],
    },
    () => [
      bodyContent.length > 0 ? h('div', getStyles('body'), bodyContent as any) : null,
      avatarNode != null
        ? h('div', getStyles('avatarWrapper'), [avatarNode as any, presenceNode])
        : presenceNode,
    ],
  )
}

const rootElement = ref<Element | null>(null)

function setRootRef(node: Element | null) {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <component :is="renderPersona" />
</template>
