<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { omitAttrs } from '../../core'
import { useInputWrapperContext } from '../Input/InputWrapper.context'

defineOptions({ name: 'PasswordInputField', inheritAttrs: false })

const attrs = useAttrs()
const context = useInputWrapperContext()

/** `rootRef` targets the `input` element. */
const inputAttrs = computed(() => omitAttrs(attrs, ['rootRef']))
const setInputRef = (node: any) => assignRef(attrs.rootRef as any, node)
</script>

<template>
  <input :ref="setInputRef" v-bind="inputAttrs" :aria-describedby="context.describedBy" />
</template>
