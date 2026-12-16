import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAppShellResize } from './use-app-shell-resize'

// The controller is reactive and needs no component: it is called directly, and its inputs
// change through the refs passed to it.
describe('@mantine-vue/core/AppShell/use-app-shell-resize', () => {
  it('marks only configured sections as enabled', () => {
    const result = useAppShellResize({ navbar: { min: 100 } })
    expect(result.navbar.enabled).toBe(true)
    expect(result.aside.enabled).toBe(false)
    expect(result.navbar.size).toBeUndefined()
  })

  it('commits sizes and calls onResizeEnd', () => {
    const onResizeEnd = vi.fn()
    const result = useAppShellResize({ navbar: {}, onResizeEnd })

    result.endResize('navbar', 320)

    expect(result.navbar.size).toBe(320)
    expect(result.sizes).toStrictEqual({ navbar: 320 })
    expect(onResizeEnd).toHaveBeenCalledWith({ navbar: 320 })
  })

  it('does not commit or call onResizeEnd when the resize is cancelled', () => {
    const onResizeEnd = vi.fn()
    const result = useAppShellResize({ navbar: {}, onResizeEnd })

    result.startResize('navbar')
    expect(result.activeSection).toBe('navbar')

    result.endResize('navbar', null)

    expect(result.activeSection).toBeNull()
    expect(result.navbar.size).toBeUndefined()
    expect(onResizeEnd).not.toHaveBeenCalled()
  })

  it('does not call callbacks for setSize and reset', () => {
    const onResize = vi.fn()
    const onResizeEnd = vi.fn()
    const result = useAppShellResize({ navbar: {}, onResize, onResizeEnd })

    result.navbar.setSize(280)
    expect(result.navbar.size).toBe(280)

    result.navbar.reset()
    expect(result.navbar.size).toBeUndefined()

    expect(onResize).not.toHaveBeenCalled()
    expect(onResizeEnd).not.toHaveBeenCalled()
  })

  it('applies initialSizes until the section is touched', () => {
    const initialSizes = ref<{ navbar?: number }>({})
    const result = useAppShellResize({ navbar: {}, initialSizes })

    expect(result.navbar.size).toBeUndefined()

    initialSizes.value = { navbar: 420 }
    expect(result.navbar.size).toBe(420)

    result.endResize('navbar', 300)
    initialSizes.value = { navbar: 500 }
    expect(result.navbar.size).toBe(300)
  })

  it('returns to the configuration after reset, ignoring initialSizes', () => {
    const result = useAppShellResize({ navbar: {}, initialSizes: { navbar: 420 } })

    expect(result.navbar.size).toBe(420)

    result.navbar.reset()
    expect(result.navbar.size).toBeUndefined()
  })

  it('resets all sections', () => {
    const result = useAppShellResize({ navbar: {}, header: {} })

    result.navbar.setSize(300)
    result.header.setSize(80)
    expect(result.sizes).toStrictEqual({ navbar: 300, header: 80 })

    result.resetAll()
    expect(result.sizes).toStrictEqual({})
  })

  it('calls onCollapseChange once per crossing', () => {
    const onCollapseChange = vi.fn()
    const result = useAppShellResize({ navbar: {}, onCollapseChange })

    result.reportCollapse('navbar', true)
    result.reportCollapse('navbar', true)
    result.reportCollapse('navbar', false)

    expect(onCollapseChange).toHaveBeenCalledTimes(2)
    expect(onCollapseChange).toHaveBeenNthCalledWith(1, 'navbar', true)
    expect(onCollapseChange).toHaveBeenNthCalledWith(2, 'navbar', false)
  })

  it('seeds the collapse state without calling onCollapseChange', () => {
    const onCollapseChange = vi.fn()
    const result = useAppShellResize({ navbar: {}, onCollapseChange })

    result.initCollapse('navbar', false)
    expect(onCollapseChange).not.toHaveBeenCalled()

    result.reportCollapse('navbar', false)
    expect(onCollapseChange).not.toHaveBeenCalled()

    result.reportCollapse('navbar', true)
    expect(onCollapseChange).toHaveBeenCalledTimes(1)
    expect(onCollapseChange).toHaveBeenCalledWith('navbar', true)
  })

  it('clears the collapse dedup state on endResize so the next drag can re-report the same direction', () => {
    const onCollapseChange = vi.fn()
    const result = useAppShellResize({ navbar: {}, onCollapseChange })

    result.reportCollapse('navbar', true)
    expect(onCollapseChange).toHaveBeenCalledTimes(1)

    result.endResize('navbar', 300)
    result.reportCollapse('navbar', true)

    expect(onCollapseChange).toHaveBeenCalledTimes(2)
    expect(onCollapseChange).toHaveBeenNthCalledWith(2, 'navbar', true)
  })

  it('calls onResize with the previewed size without committing it', () => {
    const onResize = vi.fn()
    const result = useAppShellResize({ navbar: {}, onResize })

    result.previewResize('navbar', 350)

    expect(onResize).toHaveBeenCalledWith({ navbar: 350 })
    expect(result.navbar.size).toBeUndefined()
  })

  it('resetAll returns sections to the configuration, ignoring initialSizes', () => {
    const result = useAppShellResize({
      navbar: {},
      aside: {},
      initialSizes: { navbar: 420, aside: 260 },
    })

    expect(result.sizes).toStrictEqual({ navbar: 420, aside: 260 })

    result.resetAll()

    expect(result.navbar.size).toBeUndefined()
    expect(result.sizes).toStrictEqual({})
  })

  it('calls the latest callbacks from controller methods captured in a previous render', () => {
    const firstResizeEnd = vi.fn()
    const secondResizeEnd = vi.fn()
    const firstCollapseChange = vi.fn()
    const secondCollapseChange = vi.fn()
    const onResizeEnd = ref(firstResizeEnd)
    const onCollapseChange = ref(firstCollapseChange)
    const result = useAppShellResize({ navbar: {}, onResizeEnd, onCollapseChange })

    const { endResize, reportCollapse } = result
    onResizeEnd.value = secondResizeEnd
    onCollapseChange.value = secondCollapseChange

    reportCollapse('navbar', true)
    endResize('navbar', 320)

    expect(firstResizeEnd).not.toHaveBeenCalled()
    expect(firstCollapseChange).not.toHaveBeenCalled()
    expect(secondResizeEnd).toHaveBeenCalledWith({ navbar: 320 })
    expect(secondCollapseChange).toHaveBeenCalledWith('navbar', true)
  })
})
