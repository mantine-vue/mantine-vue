<script setup lang="ts">
import { computed } from 'vue'
import { Kbd } from '@mantine-vue/core'
import { isActionVisible } from '../../actions'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfShortcutsDialog' })

const { config, getStyles, actionContext } = usePdfContext()
const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.userAgent)

const NAMES: Record<string, string> = {
  mod: isMac ? '⌘' : 'Ctrl',
  alt: isMac ? '⌥' : 'Alt',
  shift: '⇧',
  ArrowLeft: '←',
  ArrowRight: '→',
  Plus: '+',
}

const items = computed(() =>
  Object.entries(config.value.shortcuts).flatMap(([id, keys]) => {
    const action = config.value.actions.get(id)
    const [first] = Array.isArray(keys) ? keys : [keys]

    return action && first && isActionVisible(action, actionContext.value)
      ? [
          {
            id,
            label:
              typeof action.label === 'function' ? action.label(actionContext.value) : action.label,
            keys: first.split('+').map((key) => NAMES[key] ?? key),
          },
        ]
      : []
  }),
)
</script>

<template>
  <dl v-bind="getStyles('details')">
    <template v-for="item in items" :key="item.id">
      <dt>{{ item.label }}</dt>
      <dd>
        <template v-for="(key, index) in item.keys" :key="index">
          <template v-if="index > 0"> + </template><Kbd>{{ key }}</Kbd>
        </template>
      </dd>
    </template>
  </dl>
</template>
