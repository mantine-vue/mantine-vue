import { cloneVNode, isVNode, type VNode, type VNodeArrayChildren, type VNodeChild } from 'vue'

/** Content accepted by Mantine Vue props that correspond to React.ReactNode props. */
export type MantineNode = VNodeChild | (() => VNodeChild)

export interface SectionSlots {
  leftSection?: () => VNodeChild
  rightSection?: () => VNodeChild
}

/**
 * Resolves content for props that accept both a scoped slot and a plain prop.
 * Precedence: slot > prop > undefined. A slot passed by the parent always wins,
 * even if a prop is also set, so consumers can override built-in defaults from
 * their template without fighting prop-driven content.
 */
export function resolveNode(prop: MantineNode | undefined, slot?: () => VNodeChild): VNodeChild {
  if (slot) {
    return slot()
  }

  // The same prop value may be displayed in several places or again after it was unmounted.
  return toMountableNode(typeof prop === 'function' ? prop() : prop)
}

/**
 * Prepares content that may already have been mounted, for example a vnode kept in a `computed`
 * or stored by the user, to be mounted again. Nodes that were never mounted are returned as is.
 *
 * A mounted vnode remembers its element, and so does its `cloneVNode` copy. In apps created with
 * `createSSRApp` Vue takes a component vnode with an element for server-rendered markup and
 * hydrates that detached element instead of rendering: the content is missing or Vue throws.
 */
export function toMountableNode<T extends VNodeChild>(node: T): T {
  return cloneMounted(node, new Map()) as T
}

/** `dynamicChildren` is set by compiled templates and is missing from the public vnode type. */
type BlockVNode = VNode & { dynamicChildren: VNode[] | null }

function cloneMounted(node: VNodeChild, clones: Map<VNode, VNode>): VNodeChild {
  if (Array.isArray(node)) {
    const nodes = node.map((item) => cloneMounted(item, clones))
    return nodes.some((item, index) => item !== node[index]) ? nodes : node
  }

  if (!isVNode(node)) {
    return node
  }

  const children = Array.isArray(node.children)
    ? (cloneMounted(node.children, clones) as VNodeArrayChildren)
    : node.children

  if (node.el === null && children === node.children) {
    return node
  }

  const clone = cloneVNode(node) as BlockVNode
  const { dynamicChildren } = node as BlockVNode
  clone.el = null
  clone.children = children
  // Compiled templates also list their dynamic descendants, which must be the same nodes.
  clone.dynamicChildren = dynamicChildren?.map((child) => clones.get(child) ?? child) ?? null
  clones.set(node, clone)

  return clone
}

export function hasNode(node: VNodeChild): boolean {
  return node !== null && node !== undefined && node !== false
}
