import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { fireEvent, getByRole, render, tests } from '@mantine-vue-tests/core'
import { Image } from './index'

describe('@mantine-vue/core/Image', () => {
  tests.itSupportsSystemProps({
    component: Image,
    props: {},
    varsResolver: true,
    polymorphic: true,
    displayName: 'Image',
    stylesApiSelectors: ['root'],
  })

  it('sets data-fallback attribute if image cannot be loaded', async () => {
    const { rerender } = render(() => h(Image, { src: null, fallbackSrc: 'test' }))
    expect(getByRole('img').getAttribute('data-fallback')).toBe('true')

    await rerender(() => h(Image, { src: 'test', fallbackSrc: 'test' }))
    expect(getByRole('img').hasAttribute('data-fallback')).toBe(false)
  })

  it('switches to fallbackSrc when the image fails to load', async () => {
    render(() =>
      h(Image, { src: 'bad.png', fallbackSrc: 'fallback.png', radius: 'md', fit: 'contain' }),
    )
    const image = getByRole('img')
    expect(image.getAttribute('src')).toBe('bad.png')
    expect(image.getAttribute('style')).toContain('--image-radius: var(--mantine-radius-md)')
    expect(image.getAttribute('style')).toContain('--image-object-fit: contain')

    await fireEvent.dispatch(image, new Event('error'))
    expect(getByRole('img').getAttribute('src')).toBe('fallback.png')
    expect(getByRole('img').getAttribute('data-fallback')).toBe('true')
  })
})
