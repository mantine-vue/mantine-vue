import type { CSSProperties } from 'vue'
import type { SplitterPaneSize } from '@mantine-vue/hooks'
import { createSafeContext } from '../../core'

export interface SplitterContextValue {
  getStyles: (selector: string, options?: Record<string, any>) => Record<string, any>
  readonly sizes: SplitterPaneSize[]
  readonly collapsed: boolean[]
  readonly orientation: 'horizontal' | 'vertical'
  getPaneStyle: (index: number) => CSSProperties
}

export const [provideSplitterContext, useSplitterContext] = createSafeContext<SplitterContextValue>(
  'Splitter component was not found in the tree',
)
