<script setup lang="ts">
import { computed, ref } from 'vue'
import { SegmentedControl } from '@mantine-vue/core'
import { createPdfRolePermissions, PdfViewer } from '@mantine-vue/pdf-viewer'
import { contentEngine } from './pdf-engines'

type Role = 'reader' | 'reviewer' | 'editor'

const role = ref<Role>('reviewer')
const user = computed(() => ({ id: role.value, name: `A ${role.value}` }))

const permissions = createPdfRolePermissions<Role>(
  {
    reader: [],
    reviewer: ['annotate', 'comment', 'annotation:edit', 'annotation:delete', 'print'],
    editor: '*',
  },
  () => role.value,
  // Reviewers only change their own annotations.
  { ownOnly: true, user: () => user.value },
)
</script>

<template>
  <SegmentedControl v-model="role" :data="['reader', 'reviewer', 'editor']" mb="md" />
  <PdfViewer
    source="/pdf/agreement.pdf"
    :content-engine="contentEngine"
    :permissions="permissions"
    :user="user"
    style="height: 560px"
  />
</template>
