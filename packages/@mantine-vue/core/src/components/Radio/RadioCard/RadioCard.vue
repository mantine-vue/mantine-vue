<script lang="ts">
import { createVarsResolver, getRadius } from '../../../core'

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((_, { radius }) => ({
  card: {
    '--card-radius': getRadius(radius),
  },
}))

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, computed, provide, useAttrs } from 'vue'
import { assignRef, useUncontrolled } from '@mantine-vue/hooks'
import { omitAttrs, useDirection, useProps, useStyles } from '../../../core'
import { UnstyledButton } from '../../UnstyledButton'
import { useRadioGroupContext } from '../RadioGroup/RadioGroup'
import { RadioCardContextKey } from './RadioCard.context'
import type { RadioCardOwnProps, RadioCardSlots } from './RadioCard.types'
import classes from './RadioCard.module.css'

defineOptions({
  name: 'RadioCard',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<RadioCardOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  modelValue: undefined,
  checked: undefined,
  defaultChecked: undefined,
  withBorder: undefined,
  unstyled: false,
})

const emit = defineEmits<{
  'update:modelValue': [checked: boolean]
  'update:checked': [checked: boolean]
  change: [checked: boolean]
}>()

defineSlots<RadioCardSlots>()

const props = useProps('RadioCard', { withBorder: true } as const, rawProps)

const attrs = useAttrs()
const groupContext = useRadioGroupContext()

const [localChecked, setLocalChecked] = useUncontrolled<boolean>({
  value: () => (props.modelValue !== undefined ? props.modelValue : props.checked),
  defaultValue: props.defaultChecked,
  finalValue: false,
  onChange: (checked) => {
    emit('update:modelValue', checked)
    emit('update:checked', checked)
    emit('change', checked)
  },
})

/** Inside a `Radio.Group` the group's single value decides which card is checked. */
const checked = computed(() =>
  groupContext ? (groupContext.rawValue ?? groupContext.value) === props.value : localChecked.value,
)

const name = computed(() => props.name || groupContext?.name)

const getStyles = useStyles({
  name: 'RadioCard',
  props,
  classes,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

/** Getter keeps the provided object reactive without changing the shape consumers read. */
provide(RadioCardContextKey, {
  get checked() {
    return checked.value
  },
})

const cardStyles = computed(() =>
  getStyles('card', { className: attrs.class, style: attrs.style as any }),
)

function onClick(event: MouseEvent) {
  ;(attrs.onClick as ((event: MouseEvent) => void) | undefined)?.(event)
  groupContext?.onChange(props.value || '')
  // A radio cannot be unchecked by clicking it again, so this is always `true`.
  setLocalChecked(true)
}

const { dir } = useDirection()

/** Arrow keys move focus (and the selection) to the previous or next card with the same name. */
function onKeydown(event: KeyboardEvent) {
  ;(attrs.onKeydown as ((event: KeyboardEvent) => void) | undefined)?.(event)

  if (!name.value || !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
    return
  }

  event.preventDefault()
  const siblings = Array.from(
    document.querySelectorAll<HTMLButtonElement>(`[role="radio"][name="${name.value}"]`),
  )
  const currentIndex = siblings.findIndex((element) => element === event.target)
  const nextIndex = currentIndex + 1 >= siblings.length ? 0 : currentIndex + 1
  const prevIndex = currentIndex - 1 < 0 ? siblings.length - 1 : currentIndex - 1
  const ltr = dir.value === 'ltr'
  const targetIndex = {
    ArrowDown: nextIndex,
    ArrowUp: prevIndex,
    ArrowLeft: ltr ? prevIndex : nextIndex,
    ArrowRight: ltr ? nextIndex : prevIndex,
  }[event.code]!

  siblings[targetIndex].focus()
  siblings[targetIndex].click()
}

/**
 * The card installs its own click and keydown handlers, so the fallthrough ones are dropped and
 * invoked explicitly above; otherwise Vue would merge them and fire it twice.
 */
const forwardedAttrs = computed(() => omitAttrs(attrs, ['onClick', 'onKeydown']))

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <UnstyledButton
    :rootRef="setRootRef"
    v-bind="{ ...forwardedAttrs, ...cardStyles }"
    __static-selector="RadioCard"
    :mod="[{ 'with-border': props.withBorder, checked }, props.mod]"
    role="radio"
    :name="name"
    :aria-checked="checked"
    @click="onClick"
    @keydown="onKeydown"
  >
    <slot />
  </UnstyledButton>
</template>
