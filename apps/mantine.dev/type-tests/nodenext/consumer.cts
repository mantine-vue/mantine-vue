import type { Editor } from '@tiptap/vue-3'
import { Button, type MantineTheme } from '@mantine-vue/core'
import { useForm } from '@mantine-vue/form'
import { useDisclosure } from '@mantine-vue/hooks'
import {
  Link,
  RichTextEditor,
  type RichTextEditorProps,
  useRichTextEditorContext,
} from '@mantine-vue/tiptap'

/** `any` is assignable to `never` only when declarations were not resolved. */
type IsAny<T> = 0 extends 1 & T ? true : false
type Resolved<T> = IsAny<T> extends true ? never : true

export const resolved: [
  Resolved<MantineTheme>,
  Resolved<typeof Button>,
  Resolved<typeof useForm>,
  Resolved<typeof useDisclosure>,
  Resolved<typeof Link>,
  Resolved<typeof RichTextEditor>,
] = [true, true, true, true, true, true]

export function getEditorProps(editor: Editor): RichTextEditorProps {
  return { editor }
}

export function useContextEditor(): Editor | null {
  return useRichTextEditorContext().editor
}
