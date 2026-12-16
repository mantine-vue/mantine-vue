import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, type VNodeChild } from 'vue'
import { mount } from '@vue/test-utils'
import { tests } from '@mantine-vue-tests/core'
import { Portal } from './Portal'

/**
 * Portal tests mount without the shared harness: several of them remove `document.body`,
 * which the harness mounts into.
 */
const mounted: Array<ReturnType<typeof mount>> = []

function renderPortal(ui: () => VNodeChild) {
  const host = document.createElement('div')
  ;(document.body ?? document.documentElement).append(host)
  const wrapper = mount({ render: ui }, { attachTo: host })
  mounted.push(wrapper)
  return {
    unmount: () => {
      if (mounted.includes(wrapper)) {
        mounted.splice(mounted.indexOf(wrapper), 1)
        wrapper.unmount()
      }
      host.remove()
    },
  }
}

const flush = async () => {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function removeSharedPortalNodes() {
  document.querySelectorAll('[data-mantine-shared-portal-node]').forEach((node) => node.remove())
}

const ownedNodes = () =>
  document.querySelectorAll('[data-portal]:not([data-mantine-shared-portal-node])')

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  if (!document.body) {
    document.documentElement.append(document.createElement('body'))
  }
  document.body.innerHTML = ''
  removeSharedPortalNodes()
})

describe('@mantine-vue/core/Portal', () => {
  tests.itHasExtend({ component: Portal, props: {} })

  it('supports rootRef', async () => {
    const rootRef = vi.fn()
    renderPortal(() => h(Portal, { rootRef }, () => 'test'))
    await flush()
    expect(rootRef).toHaveBeenCalledTimes(1)
    expect(rootRef.mock.calls[0][0]).toBeInstanceOf(HTMLDivElement)
  })

  it('renders content inside portal', async () => {
    renderPortal(() => h(Portal, null, () => 'test-portal'))
    await flush()
    expect(document.querySelector('[data-portal]')!.textContent).toBe('test-portal')
  })

  it('supports rendering multiple portal without target', async () => {
    renderPortal(() => h(Portal, { reuseTargetNode: false }, () => 'test-portal-1'))
    renderPortal(() => h(Portal, { reuseTargetNode: false }, () => 'test-portal-2'))
    renderPortal(() => h(Portal, { reuseTargetNode: false }, () => 'test-portal-3'))
    await flush()
    expect(ownedNodes()).toHaveLength(3)
  })

  it('has correct name', () => {
    expect(Portal.name).toBe('Portal')
  })

  it('syncs its class to the generated Portal node', async () => {
    renderPortal(() =>
      h(Portal, { class: 'test-portal', reuseTargetNode: false }, () => 'test-portal'),
    )
    await flush()
    expect(ownedNodes()[0].classList.contains('test-portal')).toBe(true)
  })

  it('reuses a single shared portal node for multiple portals by default', async () => {
    removeSharedPortalNodes()
    renderPortal(() => h(Portal, null, () => 'shared-portal-1'))
    renderPortal(() => h(Portal, null, () => 'shared-portal-2'))
    await flush()
    const sharedNodes = document.querySelectorAll('[data-mantine-shared-portal-node]')
    expect(sharedNodes).toHaveLength(1)
    expect(sharedNodes[0].textContent).toContain('shared-portal-1')
    expect(sharedNodes[0].textContent).toContain('shared-portal-2')
  })

  it('recreates shared portal node when it is removed from the DOM', async () => {
    removeSharedPortalNodes()
    renderPortal(() => h(Portal, null, () => 'cached-content'))
    await flush()
    const firstNode = document.querySelector('[data-mantine-shared-portal-node]')!
    firstNode.remove()

    renderPortal(() => h(Portal, null, () => 'recreated-content'))
    await flush()
    const secondNode = document.querySelector('[data-mantine-shared-portal-node]')!
    expect(secondNode).not.toBe(firstNode)
    expect(document.body.contains(secondNode)).toBe(true)
    expect(secondNode.textContent).toBe('recreated-content')
  })

  it('adopts existing shared portal node from the DOM when cache is stale', async () => {
    removeSharedPortalNodes()
    const manualNode = document.createElement('div')
    manualNode.setAttribute('data-mantine-shared-portal-node', 'true')
    document.body.appendChild(manualNode)

    renderPortal(() => h(Portal, null, () => 'adopted-content'))
    await flush()
    expect(document.querySelectorAll('[data-mantine-shared-portal-node]')).toHaveLength(1)
    expect(manualNode.textContent).toBe('adopted-content')
  })

  it('does not crash when class is empty or contains extra spaces', async () => {
    renderPortal(() => h(Portal, { class: '', reuseTargetNode: false }, () => 'empty-class'))
    renderPortal(() =>
      h(Portal, { class: 'hello  world', reuseTargetNode: false }, () => 'class-with-spaces'),
    )
    await flush()
    expect(ownedNodes()).toHaveLength(2)
  })

  it.each([true, false])(
    'waits for the body before mounting children (reuseTargetNode=%s)',
    async (reuseTargetNode) => {
      removeSharedPortalNodes()
      const body = document.body
      const childRender = vi.fn()
      const rootRef = vi.fn()
      const Child = () => {
        childRender()
        return h('span', 'deferred-content')
      }

      body.remove()
      const { unmount } = renderPortal(() =>
        h(Portal, { reuseTargetNode, rootRef }, () => h(Child)),
      )

      try {
        await flush()
        expect(childRender).not.toHaveBeenCalled()
        expect(rootRef).not.toHaveBeenCalled()

        document.documentElement.append(body)
        await flush()

        expect(childRender).toHaveBeenCalled()
        expect(rootRef).toHaveBeenCalledTimes(1)
        expect(rootRef.mock.calls[0][0].textContent).toContain('deferred-content')
        expect(body.contains(rootRef.mock.calls[0][0])).toBe(true)
      } finally {
        if (!body.isConnected) document.documentElement.append(body)
        unmount()
      }
    },
  )

  it('uses one shared container when multiple waiting portals recover', async () => {
    removeSharedPortalNodes()
    const body = document.body
    body.remove()
    const { unmount } = renderPortal(() => [
      h(Portal, null, () => 'first-deferred'),
      h(Portal, null, () => 'second-deferred'),
    ])

    try {
      document.documentElement.append(body)
      await flush()

      const nodes = document.querySelectorAll('[data-mantine-shared-portal-node]')
      expect(nodes).toHaveLength(1)
      expect(nodes[0].textContent).toBe('first-deferredsecond-deferred')
    } finally {
      if (!body.isConnected) document.documentElement.append(body)
      unmount()
    }
  })

  it('cancels pending initialization when unmounted', async () => {
    removeSharedPortalNodes()
    const body = document.body
    const rootRef = vi.fn()
    body.remove()
    const { unmount } = renderPortal(() => h(Portal, { rootRef }, () => 'cancelled-content'))

    try {
      await flush()
      unmount()
      document.documentElement.append(body)
      await flush()

      expect(rootRef).not.toHaveBeenCalled()
      expect(document.querySelector('[data-mantine-shared-portal-node]')).toBeNull()
    } finally {
      if (!body.isConnected) document.documentElement.append(body)
      unmount()
    }
  })

  it.each(['element', 'selector'])(
    'renders into an explicit %s target without a body',
    async (targetType) => {
      const body = document.body
      const target = document.createElement('div')
      target.id = 'explicit-portal-target'
      document.documentElement.append(target)
      body.remove()
      const { unmount } = renderPortal(() =>
        h(
          Portal,
          { target: targetType === 'element' ? target : '#explicit-portal-target' },
          () => 'explicit-content',
        ),
      )

      try {
        await flush()
        expect(target.textContent).toBe('explicit-content')
        unmount()
        expect(target.isConnected).toBe(true)
      } finally {
        if (!body.isConnected) document.documentElement.append(body)
        unmount()
        target.remove()
      }
    },
  )

  it('cancels waiting when switched to an explicit target', async () => {
    const body = document.body
    const target = document.createElement('div')
    const rootRef = vi.fn()
    const state = { target: undefined as HTMLElement | undefined }
    body.remove()

    const host = document.createElement('div')
    document.documentElement.append(host)
    const wrapper = mount(
      {
        props: ['target'],
        render: (ctx: any) =>
          h(Portal, { rootRef, target: ctx.target }, () =>
            ctx.target ? 'explicit-content' : 'waiting-content',
          ),
      },
      { attachTo: host, props: { target: state.target } },
    )

    try {
      await flush()
      await wrapper.setProps({ target })
      await flush()
      expect(target.textContent).toBe('explicit-content')

      document.documentElement.append(body)
      await flush()
      expect(rootRef).toHaveBeenCalledTimes(1)
      expect(rootRef).toHaveBeenCalledWith(target)
    } finally {
      if (!body.isConnected) document.documentElement.append(body)
      wrapper.unmount()
      host.remove()
    }
  })

  it.each(['missing', 'replaced', 'reparented'])(
    'removes its owned container when the body is %s',
    async (scenario) => {
      const body = document.body
      const replacement = document.createElement('body')
      const { unmount } = renderPortal(() =>
        h(Portal, { reuseTargetNode: false }, () => 'owned-content'),
      )
      await flush()
      const node = ownedNodes()[0]

      if (scenario === 'reparented') {
        replacement.append(node)
      } else {
        body.remove()
        if (scenario === 'replaced') {
          document.documentElement.append(replacement)
        }
      }

      try {
        unmount()
        expect(node.parentNode).toBeNull()
      } finally {
        replacement.remove()
        if (!body.isConnected) document.documentElement.append(body)
        unmount()
      }
    },
  )

  describe('Vue-specific behavior', () => {
    it('moves Portal content when its target changes and removes owned nodes', async () => {
      const target = document.createElement('div')
      document.body.appendChild(target)
      const portal = mount(Portal, {
        props: { reuseTargetNode: false },
        slots: { default: () => h('div', { id: 'moving-portal-child' }, 'Portal') },
      })

      await nextTick()
      const ownedNode = document.querySelector<HTMLElement>(
        '[data-portal="true"]:not([data-mantine-shared-portal-node])',
      )
      expect(ownedNode?.querySelector('#moving-portal-child')).not.toBeNull()

      await portal.setProps({ target })
      await nextTick()
      expect(target.querySelector('#moving-portal-child')?.textContent).toBe('Portal')
      expect(ownedNode?.isConnected).toBe(false)

      portal.unmount()
      target.remove()
    })
  })
})
