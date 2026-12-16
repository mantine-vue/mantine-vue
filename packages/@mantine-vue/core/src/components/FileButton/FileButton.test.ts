import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { fireEvent, render, tests } from '@mantine-vue-tests/core'
import { Button } from '../Button'
import { FileButton } from './index'

const defaultSlots = {
  default: (props: { onClick: () => void }) =>
    h('button', { type: 'button', ...props }, 'Upload files'),
}

function setFiles(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, 'files', { configurable: true, value: files })
}

const fileInput = () => document.querySelector<HTMLInputElement>('input[type="file"]')!

describe('@mantine-vue/core/FileButton', () => {
  tests.itSupportsRef({
    component: FileButton,
    props: {},
    slots: defaultSlots,
    refType: HTMLInputElement,
    refProp: 'inputRef',
  })

  it('sets given input name', () => {
    render(() => h(FileButton, { name: 'test-name' }, defaultSlots))
    expect(fileInput().getAttribute('name')).toBe('test-name')
  })

  it('sets given input accept', () => {
    render(() => h(FileButton, { name: 'test-name', accept: 'image/png,image/jpeg' }, defaultSlots))
    expect(fileInput().getAttribute('accept')).toBe('image/png,image/jpeg')
  })

  it('has correct name', () => {
    expect(FileButton.name).toBe('FileButton')
  })

  it('passes onClick to default slot and emits selected file', async () => {
    const onChange = vi.fn()
    render(() =>
      h(
        FileButton,
        { onChange, accept: 'text/plain' },
        {
          default: ({ onClick }: { onClick: () => void }) =>
            h(Button, { onClick }, () => 'Pick file'),
        },
      ),
    )
    const clickSpy = vi.spyOn(fileInput(), 'click')
    document.querySelector<HTMLButtonElement>('button')!.click()
    expect(clickSpy).toHaveBeenCalledTimes(1)

    const file = new File(['hello'], 'hello.txt', { type: 'text/plain' })
    setFiles(fileInput(), [file])
    await fireEvent.change(fileInput())
    expect(onChange).toHaveBeenLastCalledWith(file)
  })

  it('supports multiple files and resetRef', async () => {
    const onChange = vi.fn()
    const resetRef = ref<(() => void) | null>(null)
    render(() => h(FileButton, { onChange, multiple: true, resetRef }, defaultSlots))
    const files = [new File(['a'], 'a.txt'), new File(['b'], 'b.txt')]

    setFiles(fileInput(), files)
    await fireEvent.change(fileInput())
    expect(onChange).toHaveBeenLastCalledWith(files)

    const valueSetter = vi.fn()
    Object.defineProperty(fileInput(), 'value', {
      configurable: true,
      get: () => 'C:\\fakepath\\a.txt',
      set: valueSetter,
    })
    resetRef.value?.()
    expect(valueSetter).toHaveBeenCalledWith('')
  })
})
