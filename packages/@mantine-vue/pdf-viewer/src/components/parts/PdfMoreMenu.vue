<script setup lang="ts">
import { computed } from 'vue'
import { Menu } from '@mantine-vue/core'
import { resolvePdfMenu, type PdfMenuItem } from '../../actions'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfMoreMenu' })

const props = defineProps<{ condensed?: boolean }>()
const { config, labels, controller, actionContext, compact } = usePdfContext()

/** Buttons that do not fit into the toolbar of a phone. */
const hiddenButtons = computed<PdfMenuItem[]>(() => {
  const { sections } = config.value

  return compact.value || props.condensed
    ? [
        ...(sections.history && !controller.readOnly.value ? ['undo', 'redo'] : []),
        'divider',
        ...(sections.comments ? ['comments'] : []),
        ...(sections.print ? ['print'] : []),
        ...(sections.download ? ['download'] : []),
        'divider',
      ]
    : []
})
const items = computed(() =>
  resolvePdfMenu(
    [...hiddenButtons.value, ...config.value.moreMenu],
    actionContext.value,
    config.value.actions,
  ),
)
</script>

<template>
  <Menu
    v-if="items.length > 0"
    position="bottom-end"
    shadow="md"
    :with-initial-focus-placeholder="false"
  >
    <Menu.Target>
      <PdfButton has-menu icon="dots" :label="labels.more" />
    </Menu.Target>
    <Menu.Dropdown>
      <template v-for="item in items" :key="item.key">
        <Menu.Divider v-if="item.type === 'divider'" />
        <Menu.Item
          v-else
          :disabled="item.action!.isDisabled?.(actionContext)"
          @click="controller.attempt(() => item.action!.run(actionContext))"
        >
          <template v-if="item.action!.icon" #leftSection>
            <PdfActionIcon :icon="item.action!.icon" :size="16" />
          </template>
          {{ item.label }}
        </Menu.Item>
      </template>
    </Menu.Dropdown>
  </Menu>
</template>
