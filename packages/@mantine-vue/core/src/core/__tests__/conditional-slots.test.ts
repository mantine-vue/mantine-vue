import { describe } from 'vitest'
import { h } from 'vue'
import { tests } from '@mantine-vue-tests/core'
import {
  Accordion,
  Alert,
  Autocomplete,
  Badge,
  Blockquote,
  Breadcrumbs,
  Button,
  Cascader,
  Checkbox,
  Chip,
  CloseButton,
  ColorInput,
  Divider,
  Drawer,
  EmptyState,
  Fieldset,
  FileInput,
  Indicator,
  Input,
  InputWrapper,
  List,
  Menu,
  Modal,
  MultiSelect,
  NativeSelect,
  NavLink,
  Notification,
  NumberInput,
  PasswordInput,
  Radio,
  Rating,
  RingProgress,
  SegmentedControl,
  Select,
  SemiCircleProgress,
  Slider,
  Spoiler,
  Stat,
  Stepper,
  Switch,
  Tabs,
  TagsInput,
  Textarea,
  Timeline,
  Tooltip,
  Tree,
  TreeSelect,
} from '../../components'

type Case = Omit<Parameters<typeof tests.itSupportsConditionalSlots>[0], 'component'>

const field = ['label', 'description', 'error']
const input = [...field, 'leftSection', 'rightSection']
const opened = { opened: true, onClose: () => {}, withinPortal: false }
const text = { default: () => 'content' }

/** Components that read their slots in `computed`, provided context or nested render functions. */
const cases: [name: string, component: any, options: Case][] = [
  [
    'Accordion',
    Accordion,
    {
      slots: ['chevron'],
      baseSlots: {
        default: () =>
          h(Accordion.Item, { value: 'a' }, () => h(Accordion.Control, null, () => 'a')),
      },
    },
  ],
  [
    'Accordion.Control',
    Accordion.Control,
    {
      slots: ['icon', 'chevron'],
      wrap: (node) => h(Accordion, null, () => h(Accordion.Item, { value: 'a' }, node)),
    },
  ],
  ['Alert', Alert, { slots: ['title', 'icon', 'default'] }],
  ['Autocomplete', Autocomplete, { slots: input }],
  ['Badge', Badge, { slots: ['leftSection', 'rightSection'] }],
  ['Blockquote', Blockquote, { slots: ['icon', 'cite'] }],
  [
    'Breadcrumbs',
    Breadcrumbs,
    {
      slots: ['separator'],
      baseSlots: { default: () => [h('a', 'a'), h('a', 'b')] },
    },
  ],
  ['Button', Button, { slots: ['leftSection', 'rightSection'] }],
  ['Cascader', Cascader, { props: { data: [] }, slots: input }],
  ['Checkbox', Checkbox, { slots: field }],
  ['Checkbox.Group', Checkbox.Group, { slots: field, baseSlots: text }],
  ['Chip', Chip, { props: { checked: true }, slots: ['icon'] }],
  ['CloseButton', CloseButton, { slots: ['icon'] }],
  ['ColorInput', ColorInput, { slots: input }],
  ['Divider', Divider, { slots: ['label', 'default'] }],
  ['Drawer', Drawer, { props: opened, slots: ['title'] }],
  ['EmptyState', EmptyState, { slots: ['icon', 'title', 'description'] }],
  ['Fieldset', Fieldset, { slots: ['legend'] }],
  ['FileInput', FileInput, { slots: [...input, 'placeholder'] }],
  ['Indicator', Indicator, { slots: ['label'] }],
  ['Input', Input, { slots: ['leftSection', 'rightSection'] }],
  ['Input.Wrapper', InputWrapper, { slots: field }],
  ['List', List, { slots: ['icon'], baseSlots: { default: () => h(List.Item, null, () => 'a') } }],
  ['List.Item', List.Item, { slots: ['icon'], wrap: (node) => h(List, null, node) }],
  [
    'Menu.Item',
    Menu.Item,
    {
      slots: ['leftSection', 'rightSection'],
      wrap: (node) =>
        h(Menu, { opened: true, withinPortal: false }, () => [
          h(Menu.Target, null, () => h('button')),
          h(Menu.Dropdown, null, node),
        ]),
    },
  ],
  ['Modal', Modal, { props: opened, slots: ['title'] }],
  ['MultiSelect', MultiSelect, { props: { data: ['a'] }, slots: input }],
  ['NativeSelect', NativeSelect, { slots: input }],
  ['NavLink', NavLink, { slots: ['label', 'description', 'leftSection', 'rightSection'] }],
  ['Notification', Notification, { slots: ['icon', 'title'] }],
  ['NumberInput', NumberInput, { slots: input }],
  ['PasswordInput', PasswordInput, { slots: [...input, 'visibilityToggleIcon'] }],
  ['Radio', Radio, { slots: field }],
  ['Radio.Group', Radio.Group, { slots: field, baseSlots: text }],
  ['Rating', Rating, { props: { count: 1 }, slots: ['emptySymbol'] }],
  ['RingProgress', RingProgress, { props: { sections: [] }, slots: ['label'] }],
  ['SegmentedControl', SegmentedControl, { props: { data: ['a'] }, slots: ['label'] }],
  ['Select', Select, { props: { data: ['a'] }, slots: input }],
  ['SemiCircleProgress', SemiCircleProgress, { props: { value: 10 }, slots: ['label'] }],
  ['Slider', Slider, { props: { labelAlwaysOn: true }, slots: ['label', 'thumbChildren'] }],
  [
    'Spoiler',
    Spoiler,
    {
      props: { maxHeight: -1 },
      slots: ['showLabel'],
      baseSlots: text,
    },
  ],
  ['Stat', Stat, { props: { value: 1 }, slots: ['icon', 'label', 'prefix', 'suffix'] }],
  [
    'Stepper.Step',
    Stepper.Step,
    {
      slots: ['icon', 'label', 'description'],
      wrap: (node) => h(Stepper, { active: -1 }, node),
    },
  ],
  ['Switch', Switch, { slots: [...field, 'thumbIcon', 'offLabel'] }],
  ['Switch.Group', Switch.Group, { slots: field, baseSlots: text }],
  [
    'Tabs.Tab',
    Tabs.Tab,
    {
      props: { value: 'a' },
      slots: ['leftSection', 'rightSection', 'default'],
      wrap: (node) => h(Tabs, null, () => h(Tabs.List, null, node)),
    },
  ],
  ['TagsInput', TagsInput, { slots: input }],
  ['Textarea', Textarea, { slots: [...input, 'bottomSection'] }],
  [
    'Timeline.Item',
    Timeline.Item,
    {
      slots: ['bullet', 'title'],
      wrap: (node) => h(Timeline, null, node),
    },
  ],
  [
    'Tooltip',
    Tooltip,
    {
      props: { opened: true, withinPortal: false },
      slots: ['label'],
      baseSlots: { default: () => h('button') },
    },
  ],
  ['Tree', Tree, { props: { data: [{ value: 'a', label: 'a' }] }, slots: ['renderNode', 'node'] }],
  ['TreeSelect', TreeSelect, { props: { data: [] }, slots: input }],
]

describe('conditional slots', () => {
  cases.forEach(([name, component, options]) => {
    tests.itSupportsConditionalSlots({ component, ...options }, name)
  })
})
