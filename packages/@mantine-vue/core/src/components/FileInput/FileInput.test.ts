import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  fireEvent,
  inputDefaultProps,
  inputStylesApiSelectors,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { FileInput } from './index'

const defaultProps = {
  ...inputDefaultProps,
  placeholder: 'test-placeholder',
}

function setFiles(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, 'files', { configurable: true, value: files })
}

const fileInput = () => document.querySelector<HTMLInputElement>('input[type="file"]')!

describe('@mantine-vue/core/FileInput', () => {
  tests.itSupportsSystemProps({
    component: FileInput,
    props: defaultProps,
    selector: '.mantine-FileInput-root',
    displayName: 'FileInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: FileInput,
    props: defaultProps,
    selector: 'button',
  })

  tests.itSupportsSharedInputDefaults({
    component: FileInput,
    props: defaultProps,
    componentName: 'FileInput',
  })

  it('renders placeholder, selected file name and clear button', async () => {
    const onChange = vi.fn()
    const { container } = render(() =>
      h(FileInput, { placeholder: 'Upload file', clearable: true, onChange }),
    )
    expect(container.textContent).toContain('Upload file')

    const file = new File(['hello'], 'hello.txt')
    setFiles(fileInput(), [file])
    await fireEvent.change(fileInput())
    expect(onChange).toHaveBeenLastCalledWith(file)
    expect(container.textContent).toContain('hello.txt')

    await userEvent.click(container.querySelector('button.mantine-CloseButton-root')!)
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(container.textContent).toContain('Upload file')
  })

  it('renders multiple file names', async () => {
    const { container } = render(() =>
      h(FileInput, { multiple: true, placeholder: 'Upload files' }),
    )
    setFiles(fileInput(), [new File(['a'], 'a.txt'), new File(['b'], 'b.txt')])
    await fireEvent.change(fileInput())
    expect(container.textContent).toContain('a.txt, b.txt')
  })
})
