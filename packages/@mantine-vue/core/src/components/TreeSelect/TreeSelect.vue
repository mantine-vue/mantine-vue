<script setup lang="ts">
import { computed, Fragment, h, ref, useAttrs, watch, type VNodeChild } from 'vue'
import { useDirection, useReactiveSlots } from '../../core'
import { Combobox, isExternalInputChange, useCombobox } from '../Combobox'
import { InputBase } from '../InputBase'
import { Pill } from '../Pill'
import { PillsInput } from '../PillsInput'
import TreeSelectOption from './TreeSelectOption.vue'
import { getChildrenNodesValues } from '../Tree/get-children-nodes-values/get-children-nodes-values'
import { isNodeChecked } from '../Tree/is-node-checked/is-node-checked'
import { isNodeIndeterminate } from '../Tree/is-node-indeterminate/is-node-indeterminate'
import { allValues, buildLookup, filterData } from './tree-select-utils'
import { flattenTreeSelectData } from './flatten-tree-select-data'
import { checkedToValue, expandToLeafChecked } from './get-checked-values-by-strategy'
import type {
  TreeSelectProps,
  TreeSelectRenderPillPayload,
  TreeSelectSlots,
} from './TreeSelect.types'
import classes from './TreeSelect.module.css'

defineOptions({
  name: 'TreeSelect',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<TreeSelectProps<any>>(), {
  mode: 'single',
  modelValue: undefined,
  defaultValue: undefined,
  checkStrictly: false,
  checkedStrategy: 'child',
  defaultExpandAll: false,
  expandedValues: undefined,
  expandOnClick: false,
  searchable: false,
  searchValue: undefined,
  nothingFoundMessage: undefined,
  allowDeselect: true,
  clearable: false,
  maxValues: Infinity,
  maxDisplayedValues: undefined,
  maxDisplayedValuesContent: undefined,
  withLines: true,
  hiddenInputValuesDivider: ',',
  maxDropdownHeight: 220,
  dropdownOpened: undefined,
  defaultDropdownOpened: false,
  clearSearchOnChange: true,
  openOnFocus: true,
})

const emit = defineEmits<{
  'update:modelValue': [value: any]
  'update:searchValue': [value: string]
  change: [value: any]
  'expanded-change': [values: string[]]
  remove: [value: string]
  clear: []
  'dropdown-open': []
  'dropdown-close': []
}>()

defineSlots<TreeSelectSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()
const { dir } = useDirection()

const isMulti = () => props.mode !== 'single'

const initial = props.defaultValue !== undefined ? props.defaultValue : isMulti() ? [] : null
const internal = ref<any>(initial)
const current = () => (props.modelValue !== undefined ? props.modelValue : internal.value)
const setValue = (value: any) => {
  if (props.modelValue === undefined) internal.value = value
  emit('update:modelValue', value)
  emit('change', value)
}

const initialExpanded = props.defaultExpandAll
  ? allValues(props.data)
  : (props.defaultExpandedValues ?? [])
const expandedInternal = ref<string[]>(initialExpanded)
const expanded = () => props.expandedValues ?? expandedInternal.value
const setExpanded = (values: string[]) => {
  if (props.expandedValues === undefined) expandedInternal.value = values
  emit('expanded-change', values)
}
const toggleExpand = (value: string) =>
  setExpanded(
    expanded().includes(value)
      ? expanded().filter((item) => item !== value)
      : [...expanded(), value],
  )

const nodes = computed(() => buildLookup(props.data))

/** The text shown for a value: its string label, or the value itself. */
const getNodeLabel = (nodeValue: string): string => {
  const node = nodes.value[nodeValue]
  return node && typeof node.label === 'string' ? node.label : nodeValue
}

const initialLabel = !isMulti() && current() ? getNodeLabel(current()) : ''
const internalSearch = ref(props.defaultSearchValue ?? initialLabel)
const search = () => props.searchValue ?? internalSearch.value
const setSearch = (value: string) => {
  if (props.searchValue === undefined) internalSearch.value = value
  emit('update:searchValue', value)
  combobox.resetSelectedOption()
}

/** The input must not reference the listbox when the dropdown cannot be displayed. */
const canDisplayDropdown = () =>
  !(attrs as any).disabled && !(attrs as any).readOnly && !props.comboboxProps?.disabled

const combobox = useCombobox({
  opened: () => props.dropdownOpened,
  defaultOpened: props.defaultDropdownOpened,
  onDropdownOpen: () => emit('dropdown-open'),
  onDropdownClose: () => {
    emit('dropdown-close')
    combobox.resetSelectedOption()
  },
})

const store: typeof combobox = Object.create(combobox, {
  listId: { get: () => (canDisplayDropdown() ? combobox.listId : null) },
})

const filtered = computed(() => {
  if (!props.searchable || !search()) return props.data

  if (props.mode === 'single' && current()) {
    const node = nodes.value[current() as string]
    if (node && search() === getNodeLabel(node.value)) return props.data
  }
  return filterData(props.data, search(), props.filter)
})

const renderExpandedSet = computed(() => {
  if (props.searchable && search() && filtered.value !== props.data) {
    return new Set<string>(allValues(filtered.value))
  }
  return new Set<string>(expanded())
})
const flat = computed(() =>
  flattenTreeSelectData(
    filtered.value,
    Object.fromEntries([...renderExpandedSet.value].map((value) => [value, true])),
  ),
)

const selectedArray = () => (Array.isArray(current()) ? (current() as string[]) : [])

/** Checked leaves in checkbox mode; `value` may hold parents depending on `checkedStrategy`. */
const internalChecked = computed<string[]>(() => {
  if (props.mode !== 'checkbox' || !Array.isArray(current())) return []
  return props.checkStrictly ? current() : expandToLeafChecked(current(), props.data)
})

const isChecked = (value: string) =>
  props.checkStrictly
    ? internalChecked.value.includes(value)
    : isNodeChecked(value, props.data, internalChecked.value)

const hasLoadedChildren = (value: string) => {
  const node = nodes.value[value]
  return !!node && Array.isArray(node.children) && node.children.length > 0
}

/** Removes a pill: in checkbox mode the whole subtree is unchecked unless `checkStrictly`. */
const remove = (value: string) => {
  if (props.mode === 'checkbox') {
    const childLeaves = props.checkStrictly ? [value] : getChildrenNodesValues(value, props.data)
    const next = internalChecked.value.filter((item) => !childLeaves.includes(item))
    setValue(checkedToValue(next, props.data, props.checkedStrategy))
  } else {
    setValue(selectedArray().filter((item) => item !== value))
  }
  emit('remove', value)
}

const submit = (value: string) => {
  if (props.mode === 'single') {
    // With expandOnClick: parent clicks only expand, not select
    if (props.expandOnClick && hasLoadedChildren(value)) {
      toggleExpand(value)
      return
    }
    const next = props.allowDeselect && current() === value ? null : value
    setValue(next)
    combobox.closeDropdown()
    if (props.clearSearchOnChange) {
      setSearch(next ? getNodeLabel(next) : '')
    }
    return
  }

  if (props.mode === 'multiple') {
    // With expandOnClick: parent clicks only expand, not select
    if (props.expandOnClick && hasLoadedChildren(value)) {
      toggleExpand(value)
      return
    }
    const vals = selectedArray()
    if (vals.includes(value)) {
      setValue(vals.filter((item) => item !== value))
      emit('remove', value)
    } else if (vals.length < props.maxValues) {
      setValue([...vals, value])
    } else {
      return
    }
    if (props.clearSearchOnChange) setSearch('')
    return
  }

  // checkbox mode
  const nodeChecked = isChecked(value)
  let nextChecked: string[]
  if (props.checkStrictly) {
    nextChecked = nodeChecked
      ? internalChecked.value.filter((item) => item !== value)
      : [...internalChecked.value, value]
  } else {
    const childLeaves = getChildrenNodesValues(value, props.data)
    nextChecked = nodeChecked
      ? internalChecked.value.filter((item) => !childLeaves.includes(item))
      : [...new Set([...internalChecked.value, ...childLeaves])]
  }

  const next = checkedToValue(nextChecked, props.data, props.checkedStrategy)
  if (!nodeChecked && next.length > props.maxValues) return
  setValue(next)
  if (props.clearSearchOnChange) setSearch('')

  if (props.expandOnClick && hasLoadedChildren(value) && !expanded().includes(value)) {
    toggleExpand(value)
  }
}

// A controlled single value shows its label in the searchable input.
watch(
  () => props.modelValue,
  (value) => {
    if (props.mode !== 'single' || !props.searchable) return
    if (value === null) setSearch('')
    else if (typeof value === 'string') setSearch(getNodeLabel(value))
  },
)

/**
 * The entire render is a VNode tree rather than markup.
 *
 * `Combobox.Target` clones its child to inject the target ref and the combobox
 * handlers, and that child is either a `PillsInput` carrying the value pills or a plain
 * `InputBase`, chosen at render time. Expressing that as a template would put a
 * conditional wrapper between the two and break the clone, so the tree is built with
 * `h()` and rendered through `<component :is>`.
 */
const renderRoot = (): VNodeChild => {
  const disabled = !!(attrs as any).disabled
  const readOnly = !!(attrs as any).readOnly
  const canInteract = !readOnly && !disabled
  const multiValues = selectedArray()
  const hasValue = isMulti() ? multiValues.length > 0 : current() != null
  const canClear = props.clearable && hasValue && !disabled && !readOnly
  const nothingFoundSlot = slots.nothingFoundMessage ?? slots.nothingFound
  const getNothingFound = () =>
    (nothingFoundSlot ? nothingFoundSlot() : undefined) ?? props.nothingFoundMessage
  const renderNode =
    (slots.renderNode ? (payload: any) => slots.renderNode!(payload) : undefined) ??
    props.renderNode

  const clear = (event: MouseEvent) => {
    event.stopPropagation()
    setValue(isMulti() ? [] : null)
    setSearch('')
    emit('clear')
  }

  const rightSection = canClear
    ? h(Combobox.ClearButton, { ...(attrs as any).clearButtonProps, onClick: clear })
    : (attrs as any).rightSection !== undefined || slots.rightSection
      ? (attrs as any).rightSection
      : h(Combobox.Chevron, {
          size: (attrs as any).size ?? 'sm',
          error: (attrs as any).error,
        })

  const handleKeydown = (event: KeyboardEvent, multi: boolean) => {
    if (event.key === ' ' && !props.searchable && multi) {
      event.preventDefault()
      if (canInteract) combobox.toggleDropdown()
    }

    if (
      event.key === 'Backspace' &&
      multi &&
      !search() &&
      multiValues.length &&
      !event.isComposing &&
      !readOnly
    ) {
      const removed = multiValues[multiValues.length - 1]
      emit('remove', removed)
      setValue(multiValues.slice(0, -1))
    }

    if (!combobox.dropdownOpened) return

    const currentNode = flat.value[combobox.selectedOptionIndex]
    if (!currentNode) return
    const expandKey = dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const collapseKey = dir.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft'

    if (event.key === expandKey && currentNode.hasChildren && !currentNode.expanded) {
      event.preventDefault()
      toggleExpand(currentNode.node.value)
    }

    if (event.key === collapseKey) {
      if (currentNode.hasChildren && currentNode.expanded) {
        event.preventDefault()
        toggleExpand(currentNode.node.value)
      } else if (currentNode.parent) {
        event.preventDefault()
        const parentIndex = flat.value.findIndex((item) => item.node.value === currentNode.parent)
        if (parentIndex >= 0) combobox.selectOption(parentIndex)
      }
    }
  }

  const forwarded: any = { ...attrs }
  // Focus listeners are called by the input's own handlers below: in multiple modes the
  // focusable element is the inner field, not the wrapper that receives the attributes.
  ;['name', 'form', 'rightSection', 'clearButtonProps', 'placeholder', 'onFocus', 'onBlur'].forEach(
    (key) => delete forwarded[key],
  )
  const callListener = (name: 'onFocus' | 'onBlur', event: FocusEvent) => {
    const listener = (attrs as any)[name]
    ;(Array.isArray(listener) ? listener : [listener]).forEach((fn) => fn?.(event))
  }

  const field = (multi: boolean) =>
    h(PillsInput.Field, {
      modelValue: search(),
      readonly: !props.searchable || readOnly,
      disabled,
      placeholder: !hasValue ? (attrs as any).placeholder : undefined,
      onInput: (event: Event) => {
        if (isExternalInputChange(event)) return
        setSearch((event.target as HTMLInputElement).value)
        combobox.openDropdown()
      },
      onFocus: (event: FocusEvent) => {
        callListener('onFocus', event)
        if (props.openOnFocus && props.searchable && canInteract) combobox.openDropdown()
      },
      onClick: () => {
        if (canInteract) {
          if (props.searchable) combobox.openDropdown()
          else combobox.toggleDropdown()
        }
      },
      onBlur: (event: FocusEvent) => {
        callListener('onBlur', event)
        combobox.closeDropdown()
      },
      onKeydown: (event: KeyboardEvent) => handleKeydown(event, multi),
    })

  const input = isMulti()
    ? h(
        PillsInput,
        {
          ...forwarded,
          __staticSelector: 'TreeSelect',
          disabled,
          rightSection,
          rightSectionPointerEvents: canClear ? 'all' : 'none',
        },
        () =>
          h(Pill.Group, null, () => {
            const displayed =
              props.maxDisplayedValues == null
                ? multiValues
                : multiValues.slice(0, props.maxDisplayedValues)
            const overflow = multiValues.length - displayed.length
            const renderPill = slots.renderPill ?? props.renderPill
            return [
              ...displayed.map((value) => {
                const payload: TreeSelectRenderPillPayload = {
                  node: nodes.value[value] ?? { value, label: value },
                  value,
                  onRemove: () => remove(value),
                  disabled,
                  readOnly,
                }

                return renderPill
                  ? h(Fragment as any, { key: value }, [renderPill(payload)])
                  : h(
                      Pill,
                      {
                        key: value,
                        withRemoveButton: !readOnly && !nodes.value[value]?.nodeProps?.disabled,
                        disabled,
                        onRemove: payload.onRemove,
                      },
                      () => String(nodes.value[value]?.label ?? value),
                    )
              }),
              overflow > 0
                ? h(Pill, { key: 'overflow' }, () =>
                    typeof props.maxDisplayedValuesContent === 'function'
                      ? props.maxDisplayedValuesContent(overflow)
                      : (props.maxDisplayedValuesContent ?? `+${overflow} more`),
                  )
                : null,
              // The field has to be the direct child: `Combobox.EventsTarget` clones it.
              h(Combobox.EventsTarget, { withExpandedAttribute: true }, () => field(true)),
            ]
          }),
      )
    : h(
        InputBase,
        {
          ...forwarded,
          __staticSelector: 'TreeSelect',
          component: 'input',
          disabled,
          readonly: !props.searchable || readOnly,
          pointer: !props.searchable,
          modelValue: props.searchable ? search() : current() ? getNodeLabel(current()) : '',
          placeholder: (attrs as any).placeholder,
          rightSection,
          rightSectionPointerEvents: canClear ? 'all' : 'none',
          onInput: (event: Event) => {
            if (isExternalInputChange(event)) return
            setSearch((event.target as HTMLInputElement).value)
            combobox.openDropdown()
          },
          onFocus: (event: FocusEvent) => {
            callListener('onFocus', event)
            if (props.openOnFocus && props.searchable && canInteract) combobox.openDropdown()
          },
          onClick: () => {
            if (canInteract) {
              if (props.searchable) combobox.openDropdown()
              else combobox.toggleDropdown()
            }
          },
          onKeydown: (event: KeyboardEvent) => handleKeydown(event, false),
          onBlur: (event: FocusEvent) => {
            callListener('onBlur', event)
            combobox.closeDropdown()
            setSearch(current() ? getNodeLabel(current()) : '')
          },
        },
        slots,
      )

  const renderTreeOption = (flatNode: (typeof flat.value)[number]) => {
    const { node, level, hasChildren, expanded: nodeExpanded, isLastChild, lineGuides } = flatNode
    const vals = selectedArray()

    const checked = props.mode === 'checkbox' ? isChecked(node.value) : false

    const indeterminate =
      props.mode === 'checkbox' && !props.checkStrictly
        ? isNodeIndeterminate(node.value, props.data, internalChecked.value)
        : false

    const selected =
      props.mode === 'single'
        ? current() === node.value
        : props.mode === 'multiple'
          ? vals.includes(node.value)
          : false

    return h(TreeSelectOption, {
      key: node.value,
      node,
      level,
      hasChildren,
      expanded: nodeExpanded,
      selected,
      checked,
      indeterminate,
      showCheckbox: props.mode === 'checkbox',
      isLastChild,
      lineGuides,
      withLines: props.withLines,
      onToggleExpand: toggleExpand,
      renderNode,
      chevronAriaLabels: props.chevronAriaLabels,
    })
  }

  const renderOptions = () => {
    if (flat.value.length > 0) {
      return h(
        'div',
        {
          ...props.scrollAreaProps,
          class: [classes.optionsWrapper, props.scrollAreaProps?.class],
          style: [
            {
              maxHeight:
                typeof props.maxDropdownHeight === 'number'
                  ? `${props.maxDropdownHeight}px`
                  : props.maxDropdownHeight,
              overflowY: 'auto',
            },
            props.scrollAreaProps?.style,
          ],
        },
        flat.value.map(renderTreeOption),
      )
    }

    const nothingFound = getNothingFound()
    return nothingFound != null ? h(Combobox.Empty, null, () => nothingFound) : null
  }

  const control = h(
    Combobox,
    {
      store,
      readOnly,
      size: (attrs as any).size ?? 'sm',
      __staticSelector: 'TreeSelect',
      ...props.comboboxProps,
      onOptionSubmit: submit,
    },
    () => [
      // Multiple modes anchor the dropdown on the pills wrapper and take events on
      // the inner field; the single mode input is a plain target (a button unless searchable).
      isMulti()
        ? h(Combobox.DropdownTarget, null, () => input)
        : h(
            Combobox.Target,
            { targetType: props.searchable ? 'input' : 'button', withExpandedAttribute: true },
            () => input,
          ),
      h(Combobox.Dropdown, { hidden: disabled || readOnly }, () =>
        h(Combobox.Options, null, renderOptions),
      ),
    ],
  )

  return [
    control,
    h(Combobox.HiddenInput, {
      value: current(),
      valuesDivider: props.hiddenInputValuesDivider,
      name: (attrs as any).name,
      form: (attrs as any).form,
      disabled,
      ...props.hiddenInputProps,
    }),
  ]
}
</script>

<template>
  <component :is="renderRoot" />
</template>
