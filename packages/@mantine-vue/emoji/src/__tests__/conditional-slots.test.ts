import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { EmojiPicker } from '../index'

describe('@mantine-vue/emoji conditional slots', () => {
  tests.itSupportsConditionalSlots(
    { component: EmojiPicker, props: { data: { categories: [], emojis: {} } }, slots: ['empty'] },
    'EmojiPicker',
  )
})
