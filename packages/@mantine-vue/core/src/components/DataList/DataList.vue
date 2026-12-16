<script lang="ts">
import { createVarsResolver, getFontSize, getLineHeight, getSpacing } from '../../core'

const defaultProps = { orientation: 'horizontal' } as const

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((_, { size, gap, labelWidth }) => ({
  root: {
    '--data-list-fz': getFontSize(size),
    '--data-list-lh': getLineHeight(size),
    '--data-list-gap': getSpacing(gap),
    '--data-list-label-width':
      labelWidth !== undefined
        ? typeof labelWidth === 'number'
          ? `${labelWidth}px`
          : labelWidth
        : undefined,
  },
}))

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { ref, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../core'
import { provideDataListContext } from './DataList.context'
import type { DataListOwnProps, DataListSlots } from './DataList.types'
import classes from './DataList.module.css'

defineOptions({
  name: 'DataList',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<DataListOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  withDivider: undefined,
  unstyled: false,
})

defineSlots<DataListSlots>()

const attrs = useAttrs()
const props = useProps('DataList', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'DataList',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

provideDataListContext({ getStyles })

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    v-bind="{ ...attrs, ...getStyles('root') }"
    component="dl"
    :size="props.size"
    :mod="[{ orientation: props.orientation, 'with-divider': props.withDivider }, props.mod]"
  >
    <slot />
  </Box>
</template>
