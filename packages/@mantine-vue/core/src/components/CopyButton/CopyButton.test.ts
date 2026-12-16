import { describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { render } from '@mantine-vue-tests/core'
import { Button } from '../Button'
import { CopyButton } from './index'

describe('@mantine-vue/core/CopyButton', () => {
  it('has correct component name', () => {
    expect(CopyButton.name).toBe('CopyButton')
  })

  it('exposes copied state and copy handler through scoped slot', async () => {
    const wrapper = render(() =>
      h(
        CopyButton,
        { value: 'copy me' },
        {
          default: ({ copied, copy }: any) =>
            h(Button, { onClick: copy }, () => (copied ? 'Copied' : 'Copy')),
        },
      ),
    ).wrapper

    expect(wrapper.find('button').text()).toContain('Copy')
    await wrapper.find('button').trigger('click')
    await nextTick()
    expect(wrapper.find('button').text()).toContain('Copied')
  })
})
