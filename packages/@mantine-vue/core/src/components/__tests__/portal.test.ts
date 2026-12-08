import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { Portal } from '../Portal'

const flush = async () => {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function removeSharedPortalNodes() {
  document.querySelectorAll('[data-mantine-shared-portal-node]').forEach((node) => node.remove())
}

describe('@mantine-vue/core Portal', () => {
  afterEach(() => {
    if (!document.body) {
      document.documentElement.append(document.createElement('body'))
    }
  })

  it.each([true, false])(
    'waits for the body before mounting children (reuseTargetNode=%s)',
    async (reuseTargetNode) => {
      removeSharedPortalNodes()
      const body = document.body
      const host = document.createElement('div')
      document.documentElement.append(host)
      body.remove()

      const wrapper = mount(
        { render: () => h(Portal, { reuseTargetNode }, () => h('span', 'deferred-content')) },
        { attachTo: host },
      )

      try {
        await flush()
        expect(document.documentElement.textContent).not.toContain('deferred-content')

        document.documentElement.append(body)
        await flush()

        expect(body.textContent).toContain('deferred-content')
      } finally {
        if (!body.isConnected) {
          document.documentElement.append(body)
        }
        wrapper.unmount()
        host.remove()
      }
    },
  )

  it('uses one shared container when multiple waiting portals recover', async () => {
    removeSharedPortalNodes()
    const body = document.body
    const host = document.createElement('div')
    document.documentElement.append(host)
    body.remove()

    const wrapper = mount(
      {
        render: () => [
          h(Portal, null, () => 'first-deferred'),
          h(Portal, null, () => 'second-deferred'),
        ],
      },
      { attachTo: host },
    )

    try {
      document.documentElement.append(body)
      await flush()

      const nodes = document.querySelectorAll('[data-mantine-shared-portal-node]')
      expect(nodes).toHaveLength(1)
      expect(nodes[0].textContent).toBe('first-deferredsecond-deferred')
    } finally {
      if (!body.isConnected) {
        document.documentElement.append(body)
      }
      wrapper.unmount()
      host.remove()
    }
  })

  it('cancels pending initialization when unmounted', async () => {
    removeSharedPortalNodes()
    const body = document.body
    const host = document.createElement('div')
    document.documentElement.append(host)
    body.remove()

    const wrapper = mount(
      { render: () => h(Portal, { reuseTargetNode: false }, () => 'cancelled-content') },
      { attachTo: host },
    )

    try {
      await flush()
      wrapper.unmount()
      document.documentElement.append(body)
      await flush()
      expect(body.textContent).not.toContain('cancelled-content')
      expect(body.querySelector('[data-portal]')).toBe(null)
    } finally {
      if (!body.isConnected) {
        document.documentElement.append(body)
      }
      host.remove()
    }
  })
})
