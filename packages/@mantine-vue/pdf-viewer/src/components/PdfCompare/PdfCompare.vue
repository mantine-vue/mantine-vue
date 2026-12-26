<script lang="ts">
import { createVarsResolver, getRadius } from '@mantine-vue/core'

const defaultProps = { defaultMode: 'text', withList: true } as const

const varsResolver = createVarsResolver<any>((_, { radius }) => ({
  root: { '--pdf-radius': radius === undefined ? undefined : getRadius(radius) },
}))

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import { computed, nextTick, ref, useAttrs, watch } from 'vue'
import {
  Box,
  Button,
  Group,
  Loader,
  SegmentedControl,
  UnstyledButton,
  useProps,
  useStyles,
} from '@mantine-vue/core'
import {
  usePdfCompare,
  type PdfComparePart,
  type PdfTextChange,
} from '../../composables/use-pdf-compare'
import type { PdfController } from '../../composables/use-pdf-viewer'
import { mergePdfLabels } from '../../labels'
import type { PdfSource } from '../../types'
import { PdfPage } from '../PdfPage'
import type {
  PdfCompareEmits,
  PdfCompareExposed,
  PdfCompareMode,
  PdfCompareOwnProps,
} from './PdfCompare.types'
import classes from './PdfCompare.module.css'

defineOptions({ name: 'PdfCompare', inheritAttrs: false })

const rawProps = withDefaults(defineProps<PdfCompareOwnProps>(), {
  before: undefined,
  after: undefined,
  engine: undefined,
  mode: undefined,
  defaultMode: undefined,
  ignoreCase: undefined,
  withList: undefined,
  radius: undefined,
  labels: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
  unstyled: undefined,
})

const emit = defineEmits<PdfCompareEmits>()
const attrs = useAttrs()
const props = useProps('PdfCompare', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'PdfCompare',
  props,
  classes,
  get className() {
    return attrs.class
  },
  get style() {
    return attrs.style as any
  },
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

const labels = computed(() => mergePdfLabels(props.labels))
const isController = (value: unknown): value is PdfController =>
  !!value && typeof value === 'object' && 'core' in value

const compare = usePdfCompare({
  before: isController(props.before) ? props.before : () => props.before as PdfSource | null,
  after: isController(props.after) ? props.after : () => props.after as PdfSource | null,
  engine: props.engine,
  ignoreCase: () => props.ignoreCase,
})
const { before, after, status, error, changes, activeIndex, active } = compare

watch(status, (value) => value === 'ready' && emit('complete', changes.value))

const ownMode = ref<PdfCompareMode>(props.mode ?? props.defaultMode!)
const mode = computed({
  get: () => props.mode ?? ownMode.value,
  set(value) {
    ownMode.value = value
    emit('update:mode', value)
  },
})

const rows = computed(() =>
  Array.from({ length: Math.max(before.pageList.value.length, after.pageList.value.length) }),
)

/** Parts of all changes by page. */
const createMarks = (side: 'before' | 'after') =>
  computed(() => {
    const byPage = new Map<
      number,
      { change: PdfTextChange; index: number; part: PdfComparePart }[]
    >()

    changes.value.forEach((change, index) =>
      change[side].forEach((part) =>
        byPage.set(part.pageIndex, [
          ...(byPage.get(part.pageIndex) ?? []),
          { change, index, part },
        ]),
      ),
    )

    return byPage
  })
const beforeMarks = createMarks('before')
const afterMarks = createMarks('after')
const sides = computed(() => [
  {
    key: 'before' as const,
    controller: before,
    marks: beforeMarks.value,
    title: labels.value.compareBefore,
  },
  {
    key: 'after' as const,
    controller: after,
    marks: afterMarks.value,
    title: labels.value.compareAfter,
  },
])

const getText = (parts: PdfComparePart[]) => parts.map(({ text }) => text).join(' ')

/* Shows the active change */

const scroller = ref<HTMLElement | null>(null)

watch(active, async (change) => {
  if (!change) {
    return
  }

  await nextTick()

  const element = scroller.value
  const target =
    element?.querySelector<HTMLElement>(`[data-change="${change.id}"]`) ??
    element?.querySelector<HTMLElement>(`[data-row="${change.pageIndexes.after}"]`)

  if (element && target) {
    const offset =
      target.getBoundingClientRect().top -
      element.getBoundingClientRect().top -
      element.clientHeight / 3

    element.scrollTo({ top: element.scrollTop + offset, behavior: 'smooth' })
  }
})

const rootAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs

  return rest
})
const setScroller = (node: unknown) => {
  scroller.value = node as HTMLElement | null
}

defineExpose<PdfCompareExposed>({ compare })
</script>

<template>
  <Box
    v-bind="{ ...rootAttrs, ...getStyles('root') }"
    role="region"
    :aria-label="(rootAttrs['aria-label'] as string | undefined) ?? labels.compare"
    :aria-busy="status === 'loading' || undefined"
  >
    <div v-bind="getStyles('toolbar')">
      <SegmentedControl
        v-model="mode"
        size="xs"
        :aria-label="labels.compare"
        :data="[
          { value: 'text', label: labels.compareModes.text },
          { value: 'overlay', label: labels.compareModes.overlay },
        ]"
      />
      <span role="status">
        {{
          status === 'loading'
            ? labels.compareRunning
            : status === 'ready'
              ? labels.compareChanges(changes.length)
              : ''
        }}
      </span>
      <Group gap="xs">
        <Button
          size="compact-sm"
          variant="default"
          :disabled="changes.length === 0"
          @click="compare.previous"
        >
          {{ labels.comparePrevious }}
        </Button>
        <Button
          size="compact-sm"
          variant="default"
          :disabled="changes.length === 0"
          @click="compare.next"
        >
          {{ labels.compareNext }}
        </Button>
      </Group>
    </div>

    <div v-bind="getStyles('body')">
      <div v-if="status === 'error'" v-bind="getStyles('message')" role="alert">
        {{ labels.errors[error?.code ?? 'failed'] }}
      </div>
      <div v-else-if="rows.length === 0" v-bind="getStyles('message')">
        <Loader v-if="status === 'loading'" />
        <span v-else>{{ labels.emptyTitle }}</span>
      </div>
      <div
        v-else
        :ref="setScroller"
        v-bind="getStyles('pages')"
        role="group"
        :aria-label="labels.compareModes[mode]"
        tabindex="0"
      >
        <div v-if="mode === 'text'" v-bind="getStyles('row')">
          <div v-for="side in sides" :key="side.key" v-bind="getStyles('title')">
            {{ side.title }}
          </div>
        </div>
        <div
          v-for="(_, index) in rows"
          :key="index"
          v-bind="getStyles('row')"
          :data-mode="mode"
          :data-row="index"
        >
          <template v-if="mode === 'text'">
            <div v-for="side in sides" :key="side.key" v-bind="getStyles('cell')">
              <PdfPage
                v-if="side.controller.pageList.value[index]"
                v-bind="getStyles('page')"
                :controller="side.controller"
                :page="index + 1"
                :label="`${side.title}, ${labels.page(String(index + 1))}`"
                with-text-layer
              >
                <template #default="{ toStyle }">
                  <template v-for="mark in side.marks.get(index)" :key="mark.change.id">
                    <span
                      v-for="(rect, position) in mark.part.rects"
                      :key="position"
                      v-bind="getStyles('mark', { style: toStyle(rect) })"
                      :data-change="mark.change.id"
                      :data-kind="mark.change.kind"
                      :data-active="mark.index === activeIndex || undefined"
                      aria-hidden="true"
                      @click="activeIndex = mark.index"
                    />
                  </template>
                </template>
              </PdfPage>
            </div>
          </template>
          <div v-else v-bind="getStyles('overlay')">
            <div
              v-for="side in sides"
              :key="side.key"
              :data-layer="side.key"
              style="position: relative"
            >
              <PdfPage
                v-if="side.controller.pageList.value[index]"
                :controller="side.controller"
                :page="index + 1"
                :label="`${side.title}, ${labels.page(String(index + 1))}`"
              />
            </div>
          </div>
        </div>
      </div>

      <ul
        v-if="props.withList && changes.length > 0"
        v-bind="getStyles('list')"
        :aria-label="labels.compareChanges(changes.length)"
      >
        <li v-for="(change, index) in changes" :key="change.id">
          <UnstyledButton
            v-bind="getStyles('change')"
            :data-active="index === activeIndex || undefined"
            :aria-current="index === activeIndex || undefined"
            @click="activeIndex = index"
          >
            <span v-bind="getStyles('kind')">
              <span>{{ labels.compareKinds[change.kind] }}</span>
              <span>{{ labels.page(String(change.pageIndexes.after + 1)) }}</span>
            </span>
            <del v-if="change.before.length > 0">{{ getText(change.before) }}</del>
            <ins v-if="change.after.length > 0">{{ getText(change.after) }}</ins>
          </UnstyledButton>
        </li>
      </ul>
    </div>
  </Box>
</template>
