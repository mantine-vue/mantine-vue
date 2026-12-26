import {
  Autocomplete,
  Avatar,
  Badge,
  Box,
  Button,
  Group,
  PinInput,
  Stack,
  ThemeIcon,
  createTheme,
} from '@mantine-vue/core'
import type {
  ActionIconProps,
  AlignItems,
  BadgeVariant,
  ComponentProps,
  ButtonVariant,
  FlexWrap,
  JustifyContent,
  MantineColor,
  MantineRadius,
  MantineSpacing,
  MantineThemeOverride,
  LoaderProps,
  PaperProps,
  ScrollAreaProps,
  SelectProps as SelectNamedProps,
  TableProps,
  TableThProps,
  TextInputProps,
  ThemeIconVariant,
} from '@mantine-vue/core'
import { ContextMenuProvider } from '@mantine-vue/contextmenu'
import {
  Diagram,
  DiagramToolbar,
  floorPlanExtension,
  restaurantExtension,
  useDiagram,
  useRestaurantFloor,
} from '@mantine-vue/diagram'
import type {
  DiagramDocument,
  DiagramExtension,
  DiagramNode,
  DiagramNodeType,
  DiagramProps,
  RestaurantIssue,
} from '@mantine-vue/diagram'
import { schemaResolver, useField, useForm } from '@mantine-vue/form'
import type { FormErrors, FormValidationResult, UseFormReturnType } from '@mantine-vue/form'
import { FileManager, createMemoryAdapter, useFileManager } from '@mantine-vue/file-manager'
import type {
  FileEntry,
  FileManagerAction,
  FileManagerProps,
  FileSystemAdapter,
} from '@mantine-vue/file-manager'
import { WhatsAppInbox, WhatsAppInboxModal } from '@mantine-vue/whatsapp-inbox'
import type {
  WhatsAppConversationSummary,
  WhatsAppMessageData,
  WhatsAppMessagingWindow,
  WhatsAppOutgoingMessage,
} from '@mantine-vue/whatsapp-inbox'
import type {
  ContextMenuItemOptions,
  ContextMenuOptions,
  ContextMenuProviderProps,
  ShowContextMenuFunction,
} from '@mantine-vue/contextmenu'

type ButtonProps = ComponentProps<typeof Button>
type AutocompleteProps = InstanceType<typeof Autocomplete>['$props']
type BoxPublicProps = InstanceType<typeof Box>['$props']
// Polymorphic components are generic function components with no construct signature, so
// `ComponentProps` is the accessor for them rather than `InstanceType<…>['$props']`.
type BadgeProps = ComponentProps<typeof Badge>
type ThemeIconProps = InstanceType<typeof ThemeIcon>['$props']
type PinInputProps = InstanceType<typeof PinInput>['$props']
type AvatarProps = ComponentProps<typeof Avatar>
type GroupProps = InstanceType<typeof Group>['$props']
type StackProps = InstanceType<typeof Stack>['$props']
type ContextMenuProviderPublicProps = InstanceType<typeof ContextMenuProvider>['$props']

const buttonProps: ButtonProps = {
  variant: 'filled',
  size: 'sm',
  fullWidth: true,
  rootRef: (node: HTMLButtonElement | null) => node,
}
const customButtonProps: ButtonProps = { variant: 'danger' }
const customBadgeProps: BadgeProps = { variant: 'danger' }
const customThemeIconProps: ThemeIconProps = { variant: 'danger' }
const autocompleteProps: AutocompleteProps = {
  modelValue: 'Vue',
  'onUpdate:modelValue': (value: string) => value.toUpperCase(),
}
const boxProps: BoxPublicProps = {
  my: 'xl',
  bg: 'red.5',
  mx: { base: 'xs', md: 24 },
  pos: 'relative',
  rootRef: (node: Element | null) => node,
}
const badgeThemeProps: BadgeProps = {
  size: 'xl',
  radius: 'md',
  color: 'blue.6',
}
const avatarThemeProps: AvatarProps = {
  size: 42,
  radius: 'xl',
  color: 'initials',
  allowedInitialsColors: ['blue', 'red.6'],
}
const groupStyleProps: GroupProps = {
  align: 'baseline',
  gap: 'lg',
  justify: 'space-between',
  wrap: 'nowrap',
}
const stackStyleProps: StackProps = {
  align: 'center',
  gap: 12,
  justify: 'flex-end',
}
const alignItems: AlignItems = 'stretch'
const justifyContent: JustifyContent = 'space-around'
const flexWrap: FlexWrap = 'wrap-reverse'
const color: MantineColor = 'violet.7'
const radius: MantineRadius = 'md'
const spacing: MantineSpacing = 'xl'
const actionIconNamedProps: ActionIconProps = {
  color: 'blue.6',
  radius: 'md',
  size: 'sm',
  loaderProps: { type: 'bars' },
}
const paperNamedProps: PaperProps = { radius: 'lg', shadow: 'sm', withBorder: true }
const tableNamedProps: TableProps = { layout: 'fixed', striped: 'odd', withTableBorder: true }
const tableThNamedProps: TableThProps = { className: 'header-cell' }
const textInputNamedProps: TextInputProps = {}
const contextMenuProviderProps: ContextMenuProviderProps = {
  shadow: 'sm',
  borderRadius: 'xs',
  submenuDelay: 500,
  repositionOnRepeat: true,
}
const contextMenuProviderPublicProps: ContextMenuProviderPublicProps = {
  zIndex: 9999,
  borderRadius: 4,
}
const selectForwardedProps: SelectNamedProps = {
  comboboxProps: { position: 'bottom-start', withinPortal: false },
  hiddenInputProps: { autocomplete: 'off', form: 'profile' },
  scrollAreaProps: { type: 'always', scrollbarSize: 8 },
}
const contextMenuOptions: ContextMenuOptions = {
  classNames: { root: 'menu', item: 'item', divider: 'divider' },
  styles: (theme) => ({ root: { color: theme.colors.blue[6] } }),
}
const contextMenuItems: ContextMenuItemOptions[] = [
  { key: 'copy', color: 'blue.6', onClick: () => undefined },
  { key: 'more', items: [{ key: 'nested', onClick: () => undefined }] },
  { key: 'divider' },
]
const showContextMenu: ShowContextMenuFunction = (content, options) => (event) => {
  void content
  void options
  event.preventDefault()
}

void buttonProps
void customButtonProps
void customBadgeProps
void customThemeIconProps
void autocompleteProps
void boxProps
void badgeThemeProps
void avatarThemeProps
void groupStyleProps
void stackStyleProps
void alignItems
void justifyContent
void flexWrap
void color
void radius
void spacing
void actionIconNamedProps
void paperNamedProps
void tableNamedProps
void tableThNamedProps
void textInputNamedProps
void contextMenuProviderProps
void contextMenuProviderPublicProps
void selectForwardedProps
void contextMenuOptions
void contextMenuItems
void showContextMenu

const themeOverride: MantineThemeOverride = createTheme({
  primaryColor: 'violet',
  cursorType: 'default',
  headings: { textWrap: 'balance' },
  components: {
    Button: Button.extend({ defaultProps: { variant: 'light' } }),
  },
})
void themeOverride

// @ts-expect-error cursorType only accepts `default` and `pointer`.
createTheme({ cursorType: 'text' })
// @ts-expect-error Unknown theme keys are rejected.
createTheme({ primaryColour: 'violet' })

// @ts-expect-error Box spacing props do not accept booleans.
const invalidBoxProps: BoxPublicProps = { my: true }
void invalidBoxProps

// Exported named variant types remain closed unions for editor autocomplete.
// @ts-expect-error Custom variants are accepted by component props, not built-in variant aliases.
const invalidButtonVariant: ButtonVariant = 'danger'
// @ts-expect-error Custom variants are accepted by component props, not built-in variant aliases.
const invalidBadgeVariant: BadgeVariant = 'danger'
// @ts-expect-error Custom variants are accepted by component props, not built-in variant aliases.
const invalidThemeIconVariant: ThemeIconVariant = 'danger'
void invalidButtonVariant
void invalidBadgeVariant
void invalidThemeIconVariant

// @ts-expect-error PinInput inputMode matches the HTML inputmode attribute.
const invalidPinInputProps: PinInputProps = { inputMode: 'not-an-input-mode' }
void invalidPinInputProps

const invalidSelectScrollAreaProps: SelectNamedProps = {
  // @ts-expect-error Select scrollAreaProps reuse ScrollArea's closed `type` union.
  scrollAreaProps: { type: 'sometimes' },
}
void invalidSelectScrollAreaProps

// @ts-expect-error rootRef is added to the public component by the Vue factory.
const invalidLoaderNamedRootRef: LoaderProps = { rootRef: () => undefined }
// @ts-expect-error rootRef is added to the public component by the Vue factory.
const invalidScrollAreaNamedRootRef: ScrollAreaProps = { rootRef: () => undefined }
void invalidLoaderNamedRootRef
void invalidScrollAreaNamedRootRef

// @ts-expect-error Badge size follows React Mantine and does not accept numbers.
const invalidBadgeSize: BadgeProps = { size: 12 }
// @ts-expect-error FlexWrap only accepts valid CSS flex-wrap values.
const invalidGroupWrap: FlexWrap = 'reverse'
void invalidBadgeSize
void invalidGroupWrap

// @ts-expect-error Context menu entries cannot be both actions and submenus.
const invalidContextMenuItem: ContextMenuItemOptions = {
  key: 'invalid',
  onClick: () => undefined,
  items: [],
}
void invalidContextMenuItem

/*
 * WhatsApp inbox: the public surface a consumer integrates against, checked through the built
 * declarations rather than the source, so a broken export map fails here.
 */
type WhatsAppInboxPublicProps = InstanceType<typeof WhatsAppInbox>['$props']
type WhatsAppInboxModalPublicProps = InstanceType<typeof WhatsAppInboxModal>['$props']

const whatsAppConversation: WhatsAppConversationSummary = {
  id: 'conversation-1',
  contact: { id: 'contact-1', name: 'Amina', phoneNumber: '+973 3300 1122' },
  unreadCount: 2,
  updatedAt: '2026-03-18T09:00:00.000Z',
}

const whatsAppMessage: WhatsAppMessageData = {
  id: 'message-1',
  type: 'image',
  direction: 'inbound',
  timestamp: '2026-03-18T09:00:00.000Z',
  attachment: { mediaType: 'image', url: 'https://cdn.test/a.png' },
}

/** The outgoing union is exhaustive, so a `switch` needs no default branch. */
function handleWhatsAppSend(payload: WhatsAppOutgoingMessage): string {
  switch (payload.kind) {
    case 'text':
      return payload.text
    case 'media':
      return payload.attachments.map((attachment) => attachment.mediaType).join(',')
    case 'template':
      return `${payload.name}:${payload.language}`
    case 'interactive':
      return payload.interactive.type
  }
}

const whatsAppInboxProps: WhatsAppInboxPublicProps = {
  conversations: [whatsAppConversation],
  messages: [whatsAppMessage],
  selectedConversationId: 'conversation-1',
  capabilities: {
    canSendTemplates: true,
    messagingWindow: { state: 'closed', reason: 'Window expired' },
  },
  onSend: handleWhatsAppSend,
  'onUpdate:selectedConversationId': (conversationId) => conversationId ?? '',
}

const whatsAppModalProps: WhatsAppInboxModalPublicProps = {
  opened: true,
  conversationId: 'conversation-1',
  messages: [whatsAppMessage],
  'onUpdate:opened': (opened: boolean) => opened,
}

void whatsAppInboxProps
void whatsAppModalProps

const invalidWhatsAppMessage: WhatsAppMessageData = {
  id: 'message-2',
  type: 'text',
  direction: 'inbound',
  timestamp: 0,
  text: 'Hello',
  // @ts-expect-error A text message carries `text`, never an `attachment`.
  attachment: { mediaType: 'image' },
}
void invalidWhatsAppMessage

// @ts-expect-error The messaging window state is a closed union: the backend reports it verbatim.
const invalidWindowState: WhatsAppMessagingWindow = { state: 'expired' }
void invalidWindowState

const fileManagerAdapter: FileSystemAdapter = createMemoryAdapter({
  files: [{ name: 'a.txt', content: 'a' }],
})
const fileManagerController = useFileManager({ adapter: fileManagerAdapter })
const firstVisibleEntry: FileEntry | undefined = fileManagerController.visibleEntries.value[0]
const fileManagerAction: FileManagerAction = {
  id: 'share',
  label: ({ entries }) => `Share ${entries.length}`,
  run: ({ controller }) => controller.refresh(),
}
const fileManagerProps: FileManagerProps = {
  adapter: fileManagerAdapter,
  defaultView: 'grid',
  actions: [fileManagerAction],
  sections: { sidebar: false },
}

export const fileManagerTypes = [FileManager, firstVisibleEntry, fileManagerProps]

const diagramDocument: DiagramDocument = {
  version: 1,
  nodes: [{ id: 'a', type: 'rect', x: 0, y: 0, width: 100, height: 50, style: { fill: 'blue.1' } }],
  edges: [
    { id: 'e', source: { nodeId: 'a' }, target: { point: { x: 10, y: 10 } }, type: 'orthogonal' },
  ],
}
const diagramController = useDiagram({
  document: diagramDocument,
  extensions: [floorPlanExtension({ collisions: 'prevent' }), restaurantExtension()],
})
const firstNode: DiagramNode | undefined = diagramController.nodeRef('a').value
const customNodeType: DiagramNodeType = {
  type: 'badge',
  resizable: 'proportional',
  properties: [{ path: 'data.count', label: 'Count', type: 'number' }],
}
const customExtension: DiagramExtension = { name: 'badges', nodeTypes: [customNodeType] }
const diagramProps: DiagramProps = {
  modelValue: diagramDocument,
  mode: 'select',
  grid: { type: 'dots' },
  extensions: [customExtension],
  contextMenu: [
    'copy',
    '-',
    { id: 'hello', label: 'Hello', onClick: (controller) => controller.execute('selectAll') },
  ],
}
const restaurantIssues: RestaurantIssue[] = useRestaurantFloor(diagramController).issues.value

// @ts-expect-error Interaction modes are a closed union.
const invalidDiagramProps: DiagramProps = { mode: 'draw' }
void invalidDiagramProps

export const diagramTypes = [Diagram, DiagramToolbar, firstNode, diagramProps, restaurantIssues]

const syncForm = useForm({
  initialValues: { name: '', items: [{ title: '' }] },
  validate: {
    name: (value) => (value ? null : 'Required'),
    items: { title: (value, values) => (value === values.name ? 'Duplicate' : null) },
  },
})
const syncResult: FormValidationResult = syncForm.validate()
const syncValid: boolean = syncForm.isValid()

const asyncForm = useForm({
  initialValues: { name: '', items: [{ title: '' }] },
  validate: {
    name: (value) => (value ? null : 'Required'),
    items: { title: async (value, _values, _path, signal) => (signal?.aborted ? null : value) },
  },
})
const asyncResult: Promise<FormValidationResult> = asyncForm.validate()
const asyncValid: Promise<boolean> = asyncForm.isValid('name')

// @ts-expect-error Async rules return a promise.
const invalidAsyncResult: FormValidationResult = asyncForm.validate()
void invalidAsyncResult

const functionForm = useForm({
  initialValues: { name: '' },
  validate: async (values): Promise<FormErrors> => ({ name: values.name }),
})
const functionResult: Promise<FormValidationResult> = functionForm.validate()

declare const standardSchema: Parameters<typeof schemaResolver>[0] & {
  '~standard': { validate: (value: unknown) => Promise<{ issues?: { message: string }[] }> }
}
const schemaForm = useForm({
  initialValues: { name: '' },
  validate: schemaResolver(standardSchema, { sync: false }),
})
const schemaResult: Promise<FormValidationResult> = schemaForm.validate()

const anyForms: UseFormReturnType<{ name: string; items: { title: string }[] }>[] = [
  syncForm,
  asyncForm,
]
const standaloneField = useField({ initialValue: 0, validate: async (value) => value.toFixed() })
const standaloneValue: number = standaloneField.value.value
const formField = useField({ form: asyncForm, path: 'name' })

export const formTypes = [
  syncResult,
  syncValid,
  asyncResult,
  asyncValid,
  functionResult,
  schemaResult,
  anyForms,
  standaloneValue,
  formField.validating,
]
