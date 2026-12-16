import { it } from 'vitest'
import { h, shallowRef } from 'vue'
import { rem } from '@mantine-vue/utils'
import { expectStyle } from './dom'
import { flush, render } from './render'
import { DEFAULT_SELECTOR, type ComponentTestOptions } from './shared'

/**
 * Mounts the component once and switches the style props between cases, so heavy components
 * are not remounted for every case. This also checks that style props update reactively.
 */
async function checkStyleProps(
  options: ComponentTestOptions,
  cases: Array<[Record<string, any>, Record<string, string>]>,
) {
  const current = shallowRef(cases[0][0])
  const { container, unmount } = render(() =>
    h(
      options.component,
      { ...options.props, ...current.value },
      options.slots ? { ...options.slots } : undefined,
    ),
  )

  for (const [props, styles] of cases) {
    current.value = props
    await flush()
    expectStyle(container.querySelector(options.selector || DEFAULT_SELECTOR), styles)
  }

  unmount()
}

export function itSupportsMarginsProps(
  options: ComponentTestOptions,
  name = 'supports m, mx, my, mt, mb, mr and ml props',
) {
  it(name, () =>
    checkStyleProps(options, [
      [{ m: 45 }, { margin: rem(45) }],
      [{ m: 'xl' }, { margin: 'var(--mantine-spacing-xl)' }],
      [{ mx: 34 }, { marginInline: rem(34) }],
      [{ my: 22 }, { marginBlock: rem(22) }],
      [{ mt: 13 }, { marginTop: rem(13) }],
      [{ mb: 43 }, { marginBottom: rem(43) }],
      [{ mr: 98 }, { marginRight: rem(98) }],
      [{ ml: 11 }, { marginLeft: rem(11) }],
      [{ me: 37 }, { marginInlineEnd: rem(37) }],
      [{ ms: 39 }, { marginInlineStart: rem(39) }],
    ]),
  )
}

export function itSupportsPaddingsProps(
  options: ComponentTestOptions,
  name = 'supports p, px, py, pt, pb, pr and pl props',
) {
  it(name, () =>
    checkStyleProps(options, [
      [{ p: '10%' }, { padding: '10%' }],
      [{ px: '20%' }, { paddingInline: '20%' }],
      [{ py: '30%' }, { paddingBlock: '30%' }],
      [{ pt: '40%' }, { paddingTop: '40%' }],
      [{ pb: '50%' }, { paddingBottom: '50%' }],
      [{ pr: '60%' }, { paddingRight: '60%' }],
      [{ pl: '70%' }, { paddingLeft: '70%' }],
      [{ pe: '80%' }, { paddingInlineEnd: '80%' }],
      [{ ps: '90%' }, { paddingInlineStart: '90%' }],
    ]),
  )
}

export function itSupportsColorsProps(
  options: ComponentTestOptions,
  name = 'supports c, bg and opacity props',
) {
  it(name, () =>
    checkStyleProps(options, [
      [{ c: '#FEFEFE' }, { color: '#FEFEFE' }],
      [{ bg: '#DCDCDC' }, { background: '#DCDCDC' }],
      [{ opacity: 0.85 }, { opacity: '0.85' }],
    ]),
  )
}

export function itSupportsFontsProps(
  options: ComponentTestOptions,
  name = 'supports ff, fz, lts, ta, lh, fs, tt and td props',
) {
  it(name, () =>
    checkStyleProps(options, [
      [{ fz: 'xs' }, { fontSize: 'var(--mantine-font-size-xs)' }],
      [{ fz: 32 }, { fontSize: 'calc(2rem * var(--mantine-scale))' }],
      [{ fw: 700 }, { fontWeight: '700' }],
      [{ ff: 'sans-serif' }, { fontFamily: 'sans-serif' }],
      [{ lts: 16 }, { letterSpacing: 'calc(1rem * var(--mantine-scale))' }],
      [{ ta: 'right' }, { textAlign: 'right' }],
      [{ lh: 2.25 }, { lineHeight: '2.25' }],
      [{ fs: 'italic' }, { fontStyle: 'italic' }],
      [{ tt: 'uppercase' }, { textTransform: 'uppercase' }],
      [{ td: 'underline' }, { textDecoration: 'underline' }],
    ]),
  )
}

export function itSupportsSizeProps(
  options: ComponentTestOptions,
  name = 'supports w, miw, maw, h, mih and mah props',
) {
  it(name, () =>
    checkStyleProps(options, [
      [{ w: 'xl' }, { width: 'var(--mantine-spacing-xl)' }],
      [{ w: '10%' }, { width: '10%' }],
      [{ miw: '10vh' }, { minWidth: '10vh' }],
      [{ maw: '20%' }, { maxWidth: '20%' }],
      [{ h: '10%' }, { height: '10%' }],
      [{ mih: '10vh' }, { minHeight: '10vh' }],
      [{ mah: '20%' }, { maxHeight: '20%' }],
    ]),
  )
}

export function itSupportsBackgroundProps(
  options: ComponentTestOptions,
  name = 'supports bgsz, bgp, bgr and bga props',
) {
  it(name, () =>
    checkStyleProps(options, [
      [{ bgsz: 32 }, { backgroundSize: 'calc(2rem * var(--mantine-scale))' }],
      [{ bgp: 'center' }, { backgroundPosition: 'center' }],
      [{ bgr: 'repeat' }, { backgroundRepeat: 'repeat' }],
      [{ bga: 'fixed' }, { backgroundAttachment: 'fixed' }],
    ]),
  )
}

export function itSupportsPositionProps(
  options: ComponentTestOptions,
  name = 'supports pos, top, left, bottom, right, inset and display props',
) {
  it(name, () =>
    checkStyleProps(options, [
      [{ pos: 'absolute' }, { position: 'absolute' }],
      [{ top: '1rem' }, { top: '1rem' }],
      [{ left: '2rem' }, { left: '2rem' }],
      [{ bottom: '3rem' }, { bottom: '3rem' }],
      [{ right: '4rem' }, { right: '4rem' }],
      [{ inset: '5rem' }, { inset: '5rem' }],
      [{ display: 'flex' }, { display: 'flex' }],
      [{ flex: '0 0 auto' }, { flex: '0 0 auto' }],
    ]),
  )
}
