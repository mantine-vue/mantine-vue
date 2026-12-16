import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import {
  fireEvent,
  getAllByRole,
  getByRole,
  getByText,
  queryAllByText,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { DirectionProvider } from '../../core'
import { FlatTreeNode } from './FlatTreeNode'
import { Tree } from './Tree'
import type { TreeNodeData } from './Tree.types'
import { useTree } from './use-tree'

const defaultProps = {
  data: [
    {
      label: 'Tree Node',
      value: 'tree-node',
    },
  ],
}

const complexTreeData: TreeNodeData[] = [
  {
    label: 'Node 1',
    value: 'node-1',
    children: [
      { label: 'Node 1.1', value: 'node-1-1' },
      { label: 'Node 1.2', value: 'node-1-2' },
    ],
  },
  {
    label: 'Node 2',
    value: 'node-2',
    children: [
      { label: 'Node 2.1', value: 'node-2-1' },
      {
        label: 'Node 2.2',
        value: 'node-2-2',
        children: [
          { label: 'Node 2.2.1', value: 'node-2-2-1' },
          { label: 'Node 2.2.2', value: 'node-2-2-2' },
        ],
      },
    ],
  },
  { label: 'Node 3', value: 'node-3' },
]

const renderTree = (props: Record<string, any> = {}) =>
  render(() => h(Tree, { data: complexTreeData, ...props }))

/** Renders a Tree driven by a `useTree` controller created in the component's setup. */
function renderWithController(props: Record<string, any> = {}, extra?: (tree: any) => any) {
  const TestComponent = defineComponent({
    setup() {
      const tree = useTree()
      return () => h('div', [h(Tree, { data: complexTreeData, tree, ...props }), extra?.(tree)])
    },
  })
  return render(() => h(TestComponent))
}

/** Presses a key on the focused element. */
const press = (key: string) => userEvent.keyboard(document.activeElement ?? document.body, key)

/** Drag events with a stubbed `dataTransfer`. */
function dragEvent(type: string, dataTransfer: any, init: MouseEventInit = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init })
  Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
  return event
}

const labelNode = ({ node, elementProps }: any) => h('div', elementProps, node.label)

describe('@mantine-vue/core/Tree', () => {
  tests.itSupportsSystemProps({
    component: Tree,
    props: defaultProps,
    varsResolver: true,
    polymorphic: true,
    displayName: 'Tree',
    stylesApiSelectors: ['root', 'label', 'node'],
  })

  describe('Keyboard navigation', () => {
    it('handles ArrowDown navigation', async () => {
      renderTree()
      const nodes = getAllByRole('treeitem')

      nodes[0].focus()
      await press('ArrowDown')

      expect(document.activeElement).toBe(nodes[1])
    })

    it('handles ArrowUp navigation', async () => {
      renderTree()
      const nodes = getAllByRole('treeitem')

      nodes[2].focus()
      await press('ArrowUp')

      expect(document.activeElement).toBe(nodes[1])
    })

    it('skips collapsed kept-mounted nodes during arrow navigation', async () => {
      renderTree({ keepMounted: true })
      const nodes = getAllByRole('treeitem', { hidden: true })

      nodes[0].focus()
      await press('ArrowDown')

      expect(document.activeElement).not.toBe(nodes[1])
      expect((document.activeElement as HTMLElement).getAttribute('data-value')).toBe('node-2')
    })

    it('handles Space to expand/collapse when expandOnSpace is true', async () => {
      renderWithController({ expandOnSpace: true })
      const nodes = getAllByRole('treeitem')

      expect(queryAllByText('Node 1.1')).toHaveLength(0)

      nodes[0].focus()
      await press(' ')

      expect(getByText('Node 1.1')).toBeTruthy()
    })

    it('handles ArrowRight to expand and ArrowLeft to collapse in ltr direction', async () => {
      renderTree()
      const nodes = getAllByRole('treeitem')

      expect(queryAllByText('Node 1.1')).toHaveLength(0)

      nodes[0].focus()
      await press('ArrowRight')
      expect(getByText('Node 1.1')).toBeTruthy()

      await press('ArrowLeft')
      expect(queryAllByText('Node 1.1')).toHaveLength(0)
    })

    it('mirrors ArrowLeft and ArrowRight in rtl direction', async () => {
      render(() =>
        h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
          h(Tree, { data: complexTreeData }),
        ),
      )
      const nodes = getAllByRole('treeitem')

      expect(queryAllByText('Node 1.1')).toHaveLength(0)

      nodes[0].focus()
      await press('ArrowLeft')
      expect(getByText('Node 1.1')).toBeTruthy()

      await press('ArrowRight')
      expect(queryAllByText('Node 1.1')).toHaveLength(0)
    })

    it('mirrors ArrowLeft and ArrowRight in rtl direction for FlatTreeNode', async () => {
      const TestFlat = defineComponent({
        setup() {
          const tree = useTree()
          return () =>
            h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
              h('div', { 'data-tree-root': true }, [
                h(FlatTreeNode, {
                  node: complexTreeData[0],
                  level: 1,
                  parent: null,
                  hasChildren: true,
                  expanded: tree.expandedState.value[complexTreeData[0].value] || false,
                  tree,
                }),
              ]),
            )
        },
      })

      render(() => h(TestFlat))
      const node = getByRole('treeitem')

      expect(node.getAttribute('aria-expanded')).toBe('false')

      node.focus()
      await press('ArrowLeft')
      expect(node.getAttribute('aria-expanded')).toBe('true')

      await press('ArrowRight')
      expect(node.getAttribute('aria-expanded')).toBe('false')
    })
  })

  describe('Click to expand', () => {
    it('expands node on click when expandOnClick is true', async () => {
      renderTree({ expandOnClick: true })

      expect(queryAllByText('Node 1.1')).toHaveLength(0)

      await userEvent.click(getByText('Node 1'))

      expect(getByText('Node 1.1')).toBeTruthy()
    })

    it('does not expand node on click when expandOnClick is false', async () => {
      renderTree({ expandOnClick: false })

      await userEvent.click(getByText('Node 1'))
      expect(queryAllByText('Node 1.1')).toHaveLength(0)
    })
  })

  describe('Expanded state', () => {
    it('sets aria-expanded on nodes with children', async () => {
      renderTree({ expandOnClick: true })
      const node = getAllByRole('treeitem')[0]

      expect(node.getAttribute('aria-expanded')).toBe('false')

      await userEvent.click(getByText('Node 1'))
      expect(node.getAttribute('aria-expanded')).toBe('true')

      await userEvent.click(getByText('Node 1'))
      expect(node.getAttribute('aria-expanded')).toBe('false')
    })

    it('does not set aria-expanded on leaf nodes', () => {
      renderTree()
      const leaf = getAllByRole('treeitem').find((node) => node.dataset.value === 'node-3')

      expect(leaf!.hasAttribute('aria-expanded')).toBe(false)
    })
  })

  describe('Selection', () => {
    it('selects node on click when selectOnClick is true', async () => {
      renderWithController({ selectOnClick: true })
      await userEvent.click(getByText('Node 1'))

      const nodes = getAllByRole('treeitem')
      expect(nodes[0].getAttribute('aria-selected')).toBe('true')
    })
  })

  describe('Checked state', () => {
    it('checks node on space when checkOnSpace is true', async () => {
      const { container } = renderWithController({ checkOnSpace: true }, (tree) =>
        h('div', { 'data-testid': 'checked' }, JSON.stringify(tree.checkedState.value)),
      )
      const nodes = getAllByRole('treeitem')

      nodes[0].focus()
      await press(' ')

      const checkedState = JSON.parse(
        container.querySelector('[data-testid="checked"]')!.textContent!,
      )
      expect(checkedState).toContain('node-1-1')
      expect(checkedState).toContain('node-1-2')
    })
  })

  describe('Outside click', () => {
    it('clears selection on outside click when clearSelectionOnOutsideClick is true', async () => {
      const TestComponent = defineComponent({
        setup() {
          const tree = useTree()
          return () =>
            h('div', [
              h('div', { 'data-testid': 'outside' }, 'Outside'),
              h(Tree, {
                data: complexTreeData,
                tree,
                selectOnClick: true,
                clearSelectionOnOutsideClick: true,
              }),
            ])
        },
      })

      const { container } = render(() => h(TestComponent))
      await userEvent.click(getByText('Node 1'))

      const nodes = getAllByRole('treeitem')
      expect(nodes[0].getAttribute('aria-selected')).toBe('true')

      await userEvent.click(container.querySelector('[data-testid="outside"]')!)
      expect(nodes[0].getAttribute('aria-selected')).not.toBe('true')
    })
  })

  describe('Custom renderNode', () => {
    it('renders custom node content using renderNode prop', () => {
      const renderNode = vi.fn(({ node }: any) =>
        h('div', { 'data-testid': `custom-${node.value}` }, node.label),
      )

      const { container } = renderTree({ renderNode })

      expect(container.querySelector('[data-testid="custom-node-1"]')).not.toBe(null)
      expect(renderNode).toHaveBeenCalled()
    })

    it('passes correct payload to renderNode', () => {
      const renderNode = vi.fn(({ node }: any) => h('div', node.label))

      renderTree({ renderNode })

      expect(renderNode).toHaveBeenCalledWith(
        expect.objectContaining({
          node: expect.any(Object),
          level: expect.any(Number),
          expanded: expect.any(Boolean),
          hasChildren: expect.any(Boolean),
          selected: expect.any(Boolean),
          tree: expect.any(Object),
          elementProps: expect.any(Object),
        }),
      )
    })

    it('passes hasChildren based on non-empty children/hasChildren flag', () => {
      const renderNode = vi.fn(({ node }: any) => h('div', node.label))

      const getHasChildren = (value: string) =>
        renderNode.mock.calls.find(([payload]: any) => payload.node.value === value)?.[0]
          .hasChildren

      render(() =>
        h(Tree, {
          data: [
            {
              label: 'Populated',
              value: 'populated',
              children: [{ label: 'Child', value: 'child' }],
            },
            { label: 'Empty', value: 'empty', children: [] },
            { label: 'Empty explicit', value: 'empty-explicit', children: [], hasChildren: false },
            { label: 'Async', value: 'async', hasChildren: true },
            { label: 'Leaf', value: 'leaf' },
          ],
          renderNode,
        }),
      )

      expect(getHasChildren('populated')).toBe(true)
      expect(getHasChildren('empty')).toBe(false)
      expect(getHasChildren('empty-explicit')).toBe(false)
      expect(getHasChildren('async')).toBe(true)
      expect(getHasChildren('leaf')).toBe(false)
    })
  })

  describe('Drag and drop', () => {
    it('makes node draggable by default when onDragDrop is provided', () => {
      renderTree({ onDragDrop: () => {}, renderNode: labelNode })

      const label = getByText('Node 1')
      expect(label.getAttribute('draggable')).toBe('true')
    })

    it('keeps node non-draggable by default when withDragHandle is set', () => {
      renderTree({
        withDragHandle: true,
        onDragDrop: () => {},
        renderNode: ({ node, elementProps, dragHandleProps }: any) =>
          h('div', elementProps, [
            h('span', { 'data-testid': `handle-${node.value}`, ...dragHandleProps }, '::'),
            h('span', node.label),
          ]),
      })

      const label = getByText('Node 1').parentElement!
      expect(label.getAttribute('draggable')).toBe('false')
    })

    it('exposes dragHandleProps in renderNode payload when withDragHandle is true', () => {
      const renderNode = vi.fn(labelNode)

      renderTree({ withDragHandle: true, onDragDrop: () => {}, renderNode })

      expect(renderNode).toHaveBeenCalledWith(
        expect.objectContaining({
          dragHandleProps: expect.objectContaining({
            onMousedown: expect.any(Function),
          }),
        }),
      )
    })

    it('passes undefined dragHandleProps when withDragHandle is not set', () => {
      const renderNode = vi.fn(labelNode)

      renderTree({ onDragDrop: () => {}, renderNode })

      expect(renderNode).toHaveBeenCalledWith(
        expect.objectContaining({ dragHandleProps: undefined }),
      )
    })

    it('calls allowDrop to gate drop behavior', async () => {
      const allowDrop = vi.fn(() => false)
      const onDragDrop = vi.fn()
      const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' }

      renderTree({ allowDrop, onDragDrop, renderNode: labelNode })

      const source = getByText('Node 1')
      const target = getByText('Node 3')

      await fireEvent.dispatch(source, dragEvent('dragstart', dataTransfer))
      await fireEvent.dispatch(target, dragEvent('dragover', dataTransfer, { clientY: 0 }))

      expect(allowDrop).toHaveBeenCalledWith(
        expect.objectContaining({
          draggedNode: 'node-1',
          targetNode: 'node-3',
        }),
      )
      expect(target.hasAttribute('data-drag-over')).toBe(false)

      await fireEvent.dispatch(target, dragEvent('drop', dataTransfer))
      expect(onDragDrop).not.toHaveBeenCalled()
    })

    it('permits drop when allowDrop returns true', async () => {
      const allowDrop = vi.fn(() => true)
      const onDragDrop = vi.fn()
      const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' }

      renderTree({ allowDrop, onDragDrop, renderNode: labelNode })

      const source = getByText('Node 1')
      const target = getByText('Node 3')

      await fireEvent.dispatch(source, dragEvent('dragstart', dataTransfer))
      await fireEvent.dispatch(target, dragEvent('dragover', dataTransfer, { clientY: 0 }))
      await fireEvent.dispatch(target, dragEvent('drop', dataTransfer))

      expect(onDragDrop).toHaveBeenCalledWith(
        expect.objectContaining({
          draggedNode: 'node-1',
          targetNode: 'node-3',
        }),
      )
    })
  })
})
