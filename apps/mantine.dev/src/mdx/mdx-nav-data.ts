export interface MdxNavItem {
  label: string
  link: string
}

export interface MdxNavGroup {
  title: string | null
  pages: MdxNavItem[]
}

export interface MdxNavCategory {
  category: string
  groups: MdxNavGroup[]
}

const LAYOUT_PAGES: MdxNavItem[] = [
  { label: 'AppShell', link: '/core/app-shell' },
  { label: 'AspectRatio', link: '/core/aspect-ratio' },
  { label: 'Center', link: '/core/center' },
  { label: 'Container', link: '/core/container' },
  { label: 'Flex', link: '/core/flex' },
  { label: 'Grid', link: '/core/grid' },
  { label: 'Group', link: '/core/group' },
  { label: 'SimpleGrid', link: '/core/simple-grid' },
  { label: 'Space', link: '/core/space' },
  { label: 'Splitter', link: '/core/splitter' },
  { label: 'Stack', link: '/core/stack' },
]

const INPUTS_PAGES: MdxNavItem[] = [
  { label: 'AlphaSlider', link: '/core/alpha-slider' },
  { label: 'AngleSlider', link: '/core/angle-slider' },
  { label: 'Checkbox', link: '/core/checkbox' },
  { label: 'Chip', link: '/core/chip' },
  { label: 'ColorInput', link: '/core/color-input' },
  { label: 'ColorPicker', link: '/core/color-picker' },
  { label: 'ColorWheel', link: '/core/color-wheel' },
  { label: 'Fieldset', link: '/core/fieldset' },
  { label: 'FileInput', link: '/core/file-input' },
  { label: 'HueSlider', link: '/core/hue-slider' },
  { label: 'Input', link: '/core/input' },
  { label: 'JsonInput', link: '/core/json-input' },
  { label: 'MaskInput', link: '/core/mask-input' },
  { label: 'NativeSelect', link: '/core/native-select' },
  { label: 'NumberInput', link: '/core/number-input' },
  { label: 'PhoneInput', link: '/core/phone-input' },
  { label: 'PasswordInput', link: '/core/password-input' },
  { label: 'PinInput', link: '/core/pin-input' },
  { label: 'Radio', link: '/core/radio' },
  { label: 'RangeSlider', link: '/core/range-slider' },
  { label: 'Rating', link: '/core/rating' },
  { label: 'SegmentedControl', link: '/core/segmented-control' },
  { label: 'Slider', link: '/core/slider' },
  { label: 'Switch', link: '/core/switch' },
  { label: 'Textarea', link: '/core/textarea' },
  { label: 'TextInput', link: '/core/text-input' },
]

const COMBOBOX_PAGES: MdxNavItem[] = [
  { label: 'Autocomplete', link: '/core/autocomplete' },
  { label: 'Cascader', link: '/core/cascader' },
  { label: 'Combobox', link: '/core/combobox' },
  { label: 'ComboboxPopover', link: '/core/combobox-popover' },
  { label: 'MultiSelect', link: '/core/multi-select' },
  { label: 'Mentions', link: '/core/mentions' },
  { label: 'Pill', link: '/core/pill' },
  { label: 'PillsInput', link: '/core/pills-input' },
  { label: 'Select', link: '/core/select' },
  { label: 'TagsInput', link: '/core/tags-input' },
  { label: 'TreeSelect', link: '/core/tree-select' },
]

const BUTTONS_PAGES: MdxNavItem[] = [
  { label: 'ActionIcon', link: '/core/action-icon' },
  { label: 'Button', link: '/core/button' },
  { label: 'CloseButton', link: '/core/close-button' },
  { label: 'CopyButton', link: '/core/copy-button' },
  { label: 'DownloadTrigger', link: '/core/download-trigger' },
  { label: 'FileButton', link: '/core/file-button' },
  { label: 'UnstyledButton', link: '/core/unstyled-button' },
]

const NAVIGATION_PAGES: MdxNavItem[] = [
  { label: 'Anchor', link: '/core/anchor' },
  { label: 'Breadcrumbs', link: '/core/breadcrumbs' },
  { label: 'Burger', link: '/core/burger' },
  { label: 'NavLink', link: '/core/nav-link' },
  { label: 'Pagination', link: '/core/pagination' },
  { label: 'Stepper', link: '/core/stepper' },
  { label: 'TableOfContents', link: '/core/table-of-contents' },
  { label: 'Tabs', link: '/core/tabs' },
  { label: 'Tree', link: '/core/tree' },
]

const FEEDBACK_PAGES: MdxNavItem[] = [
  { label: 'Alert', link: '/core/alert' },
  { label: 'Loader', link: '/core/loader' },
  { label: 'Notification', link: '/core/notification' },
  { label: 'Progress', link: '/core/progress' },
  { label: 'RingProgress', link: '/core/ring-progress' },
  { label: 'SemiCircleProgress', link: '/core/semi-circle-progress' },
  { label: 'Skeleton', link: '/core/skeleton' },
]

const OVERLAYS_PAGES: MdxNavItem[] = [
  { label: 'Affix', link: '/core/affix' },
  { label: 'ActionBar', link: '/core/action-bar' },
  { label: 'Dialog', link: '/core/dialog' },
  { label: 'Drawer', link: '/core/drawer' },
  { label: 'FloatingIndicator', link: '/core/floating-indicator' },
  { label: 'FloatingWindow', link: '/core/floating-window' },
  { label: 'HoverCard', link: '/core/hover-card' },
  { label: 'LoadingOverlay', link: '/core/loading-overlay' },
  { label: 'Menu', link: '/core/menu' },
  { label: 'Menubar', link: '/core/menubar' },
  { label: 'Modal', link: '/core/modal' },
  { label: 'Overlay', link: '/core/overlay' },
  { label: 'Popover', link: '/core/popover' },
  { label: 'Tooltip', link: '/core/tooltip' },
  { label: 'Tour', link: '/core/tour' },
]

const DATA_DISPLAY_PAGES: MdxNavItem[] = [
  { label: 'Accordion', link: '/core/accordion' },
  { label: 'Avatar', link: '/core/avatar' },
  { label: 'BackgroundImage', link: '/core/background-image' },
  { label: 'Badge', link: '/core/badge' },
  { label: 'Card', link: '/core/card' },
  { label: 'ColorSwatch', link: '/core/color-swatch' },
  { label: 'CompareSlider', link: '/core/compare-slider' },
  { label: 'DataList', link: '/core/data-list' },
  { label: 'EmptyState', link: '/core/empty-state' },
  { label: 'Image', link: '/core/image' },
  { label: 'Indicator', link: '/core/indicator' },
  { label: 'Kbd', link: '/core/kbd' },
  { label: 'NumberFormatter', link: '/core/number-formatter' },
  { label: 'OverflowList', link: '/core/overflow-list' },
  { label: 'Persona', link: '/core/persona' },
  { label: 'QRCode', link: '/core/qr-code' },
  { label: 'RollingNumber', link: '/core/rolling-number' },
  { label: 'Spoiler', link: '/core/spoiler' },
  { label: 'Stat', link: '/core/stat' },
  { label: 'ThemeIcon', link: '/core/theme-icon' },
  { label: 'Timeline', link: '/core/timeline' },
]

const TYPOGRAPHY_PAGES: MdxNavItem[] = [
  { label: 'Blockquote', link: '/core/blockquote' },
  { label: 'Code', link: '/core/code' },
  { label: 'Highlight', link: '/core/highlight' },
  { label: 'List', link: '/core/list' },
  { label: 'Mark', link: '/core/mark' },
  { label: 'Table', link: '/core/table' },
  { label: 'Text', link: '/core/text' },
  { label: 'Title', link: '/core/title' },
]

const MISCELLANEOUS_PAGES: MdxNavItem[] = [
  { label: 'Box', link: '/core/box' },
  { label: 'Collapse', link: '/core/collapse' },
  { label: 'Divider', link: '/core/divider' },
  { label: 'FocusTrap', link: '/core/focus-trap' },
  { label: 'Marquee', link: '/core/marquee' },
  { label: 'Paper', link: '/core/paper' },
  { label: 'Portal', link: '/core/portal' },
  { label: 'ScrollArea', link: '/core/scroll-area' },
  { label: 'Scroller', link: '/core/scroller' },
  { label: 'Tilt', link: '/core/tilt' },
  { label: 'Transition', link: '/core/transition' },
  { label: 'Toggle', link: '/core/toggle' },
  { label: 'Toolbar', link: '/core/toolbar' },
  { label: 'VisuallyHidden', link: '/core/visually-hidden' },
]

const DATES_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/dates/getting-started' },
  { label: 'DatePicker', link: '/dates/date-picker' },
  { label: 'DatePickerInput', link: '/dates/date-picker-input' },
  { label: 'WeekPicker', link: '/dates/week-picker' },
  { label: 'WeekPickerInput', link: '/dates/week-picker-input' },
  { label: 'DateTimePicker', link: '/dates/date-time-picker' },
  { label: 'InlineDateTimePicker', link: '/dates/inline-date-time-picker' },
  { label: 'DateInput', link: '/dates/date-input' },
  { label: 'MaskedDateInput', link: '/dates/masked-date-input' },
  { label: 'MonthPicker', link: '/dates/month-picker' },
  { label: 'MonthPickerInput', link: '/dates/month-picker-input' },
  { label: 'QuarterPicker', link: '/dates/quarter-picker' },
  { label: 'QuarterPickerInput', link: '/dates/quarter-picker-input' },
  { label: 'YearPicker', link: '/dates/year-picker' },
  { label: 'YearPickerInput', link: '/dates/year-picker-input' },
  { label: 'TimeInput', link: '/dates/time-input' },
  { label: 'TimePicker', link: '/dates/time-picker' },
  { label: 'TimeGrid', link: '/dates/time-grid' },
  { label: 'TimeValue', link: '/dates/time-value' },
  { label: 'MiniCalendar', link: '/dates/mini-calendar' },
  { label: 'Calendar', link: '/dates/calendar' },
]

const FORM_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/form/package' },
  { label: 'use-form', link: '/form/use-form' },
  { label: 'Values', link: '/form/values' },
  { label: 'getInputProps', link: '/form/get-input-props' },
  { label: 'Validation', link: '/form/validation' },
  { label: 'Errors', link: '/form/errors' },
  { label: 'Touched and dirty', link: '/form/status' },
  { label: 'Validators', link: '/form/validators' },
  { label: 'Schema validation', link: '/form/schema-validation' },
  { label: 'use-field', link: '/form/use-field' },
  { label: 'createFormContext', link: '/form/create-form-context' },
]

const EMOJI_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/emoji/getting-started' },
  { label: 'EmojiPicker', link: '/emoji/emoji-picker' },
  { label: 'EmojiPickerPopover', link: '/emoji/emoji-picker-popover' },
  { label: 'EmojiPickerInput', link: '/emoji/emoji-picker-input' },
]

const OTHER_EXTENSIONS_PAGES: MdxNavItem[] = [
  { label: 'CodeHighlight', link: '/x/code-highlight' },
  { label: 'JsonViewer', link: '/x/json-viewer' },
  { label: 'Diff', link: '/x/diff' },
  { label: 'ContextMenu', link: '/x/contextmenu' },
  { label: 'Notifications system', link: '/x/notifications' },
  { label: 'Spotlight', link: '/x/spotlight' },
  { label: 'Carousel', link: '/x/carousel' },
  { label: 'Lightbox', link: '/x/lightbox' },
  { label: 'QRCode', link: '/x/qr-code' },
  { label: 'Table', link: '/x/table' },
  { label: 'Dropzone', link: '/x/dropzone' },
  { label: 'NavigationProgress', link: '/x/nprogress' },
  { label: 'Modals manager', link: '/x/modals' },
  { label: 'Rich text editor', link: '/x/tiptap' },
]

const DIAGRAM_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/diagram/getting-started' },
  { label: 'Diagram component', link: '/diagram/diagram' },
  { label: 'Nodes and shapes', link: '/diagram/nodes' },
  { label: 'Connectors', link: '/diagram/connectors' },
  { label: 'Editing and keyboard', link: '/diagram/editing' },
  { label: 'Floor plans', link: '/diagram/floor-plans' },
  { label: 'Restaurant floor plans', link: '/diagram/restaurant' },
  { label: 'Saving and export', link: '/diagram/serialization' },
  { label: 'Extensions and API', link: '/diagram/extensions' },
  { label: 'Architecture and performance', link: '/diagram/performance' },
  { label: 'Features and limitations', link: '/diagram/features' },
]

const FILE_MANAGER_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/file-manager/getting-started' },
  { label: 'FileManager', link: '/file-manager/file-manager' },
  { label: 'Backend adapters', link: '/file-manager/adapters' },
  { label: 'Customization', link: '/file-manager/customization' },
  { label: 'Actions and menus', link: '/file-manager/actions' },
  { label: 'Previews', link: '/file-manager/previews' },
  { label: 'Uploads', link: '/file-manager/uploads' },
  { label: 'Mobile and accessibility', link: '/file-manager/mobile' },
  { label: 'Features and limitations', link: '/file-manager/features' },
]

const KANBAN_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/kanban/getting-started' },
  { label: 'Kanban component', link: '/kanban/kanban' },
  { label: 'Columns and swimlanes', link: '/kanban/columns-and-swimlanes' },
  { label: 'Cards and forms', link: '/kanban/cards' },
  { label: 'Drag and drop', link: '/kanban/drag-and-drop' },
  { label: 'Workflow and permissions', link: '/kanban/workflow' },
  { label: 'Backend integration', link: '/kanban/backend' },
  { label: 'use-kanban', link: '/kanban/use-kanban' },
  { label: 'Customization', link: '/kanban/customization' },
  { label: 'Accessibility and mobile', link: '/kanban/accessibility' },
  { label: 'Architecture and performance', link: '/kanban/performance' },
  { label: 'Examples', link: '/kanban/examples' },
  { label: 'Features and limitations', link: '/kanban/features' },
]

const PDF_VIEWER_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/pdf-viewer/getting-started' },
  { label: 'PdfViewer component', link: '/pdf-viewer/pdf-viewer' },
  { label: 'Annotations and comments', link: '/pdf-viewer/annotations' },
  { label: 'Forms', link: '/pdf-viewer/forms' },
  { label: 'Signatures', link: '/pdf-viewer/signatures' },
  { label: 'Pages', link: '/pdf-viewer/pages' },
  { label: 'Editing content', link: '/pdf-viewer/editing' },
  { label: 'Security and redaction', link: '/pdf-viewer/security' },
  { label: 'Export and printing', link: '/pdf-viewer/import-export' },
  { label: 'Backend and collaboration', link: '/pdf-viewer/backend' },
  { label: 'use-pdf-viewer', link: '/pdf-viewer/use-pdf-viewer' },
  { label: 'Customization', link: '/pdf-viewer/customization' },
  { label: 'Comparison, tabs and pages', link: '/pdf-viewer/components' },
  { label: 'Accessibility and mobile', link: '/pdf-viewer/accessibility' },
  { label: 'Performance', link: '/pdf-viewer/performance' },
  { label: 'Examples', link: '/pdf-viewer/examples' },
  { label: 'Browsers, licenses and help', link: '/pdf-viewer/support' },
  { label: 'Features and limitations', link: '/pdf-viewer/features' },
]

const GANTT_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/gantt/getting-started' },
  { label: 'Gantt component', link: '/gantt/gantt' },
  { label: 'Tasks', link: '/gantt/tasks' },
  { label: 'Scheduling', link: '/gantt/scheduling' },
  { label: 'Resources and costs', link: '/gantt/resources' },
  { label: 'Timeline', link: '/gantt/timeline' },
  { label: 'Task list', link: '/gantt/task-list' },
  { label: 'Editing', link: '/gantt/editing' },
  { label: 'Baselines and scenarios', link: '/gantt/baselines-and-scenarios' },
  { label: 'Rules and permissions', link: '/gantt/rules' },
  { label: 'Backend integration', link: '/gantt/backend' },
  { label: 'Import and export', link: '/gantt/import-export' },
  { label: 'use-gantt', link: '/gantt/use-gantt' },
  { label: 'Customization', link: '/gantt/customization' },
  { label: 'Accessibility and mobile', link: '/gantt/accessibility' },
  { label: 'Architecture and performance', link: '/gantt/performance' },
  { label: 'Examples', link: '/gantt/examples' },
  { label: 'Features and limitations', link: '/gantt/features' },
]

const WHATSAPP_INBOX_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/whatsapp-inbox/getting-started' },
  { label: 'WhatsAppInbox', link: '/whatsapp-inbox/inbox' },
  { label: 'Conversation list', link: '/whatsapp-inbox/conversation-list' },
  { label: 'Conversation', link: '/whatsapp-inbox/conversation' },
  { label: 'Messages', link: '/whatsapp-inbox/messages' },
  { label: 'Composer', link: '/whatsapp-inbox/composer' },
  { label: 'Messaging window', link: '/whatsapp-inbox/messaging-window' },
  { label: 'Templates', link: '/whatsapp-inbox/templates' },
  { label: 'Interactive messages', link: '/whatsapp-inbox/interactive-messages' },
  { label: 'Media and uploads', link: '/whatsapp-inbox/media' },
  { label: 'Modal and drawer', link: '/whatsapp-inbox/modal-and-drawer' },
  { label: 'Backend integration', link: '/whatsapp-inbox/integration' },
  { label: 'Customization', link: '/whatsapp-inbox/customization' },
  { label: 'TypeScript model', link: '/whatsapp-inbox/types' },
]

const HOOKS_UI_AND_DOM_PAGES: MdxNavItem[] = [
  { label: 'use-active-element', link: '/hooks/use-active-element' },
  { label: 'use-click-outside', link: '/hooks/use-click-outside' },
  { label: 'use-collapse', link: '/hooks/use-collapse' },
  { label: 'use-color-scheme', link: '/hooks/use-color-scheme' },
  { label: 'use-element-size', link: '/hooks/use-element-size' },
  { label: 'use-event-listener', link: '/hooks/use-event-listener' },
  { label: 'use-focus-return', link: '/hooks/use-focus-return' },
  { label: 'use-focus-trap', link: '/hooks/use-focus-trap' },
  { label: 'use-focus-within', link: '/hooks/use-focus-within' },
  { label: 'use-fullscreen', link: '/hooks/use-fullscreen' },
  { label: 'use-hotkeys', link: '/hooks/use-hotkeys' },
  { label: 'use-hover', link: '/hooks/use-hover' },
  { label: 'use-intersection', link: '/hooks/use-intersection' },
  { label: 'use-media-query', link: '/hooks/use-media-query' },
  { label: 'use-mouse', link: '/hooks/use-mouse' },
  { label: 'use-move', link: '/hooks/use-move' },
  { label: 'use-tilt', link: '/hooks/use-tilt' },
  { label: 'use-radial-move', link: '/hooks/use-radial-move' },
  { label: 'use-floating-window', link: '/hooks/use-floating-window' },
  { label: 'use-scroller', link: '/hooks/use-scroller' },
  { label: 'use-reduced-motion', link: '/hooks/use-reduced-motion' },
  { label: 'use-resize-observer', link: '/hooks/use-resize-observer' },
  { label: 'use-mutation-observer', link: '/hooks/use-mutation-observer' },
  { label: 'use-scroll-into-view', link: '/hooks/use-scroll-into-view' },
  { label: 'use-scroll-spy', link: '/hooks/use-scroll-spy' },
  { label: 'use-viewport-size', link: '/hooks/use-viewport-size' },
  { label: 'use-window-event', link: '/hooks/use-window-event' },
  { label: 'use-window-scroll', link: '/hooks/use-window-scroll' },
  { label: 'use-in-viewport', link: '/hooks/use-in-viewport' },
  { label: 'use-orientation', link: '/hooks/use-orientation' },
  { label: 'use-file-dialog', link: '/hooks/use-file-dialog' },
  { label: 'use-long-press', link: '/hooks/use-long-press' },
  { label: 'use-drag', link: '/hooks/use-drag' },
  { label: 'use-splitter', link: '/hooks/use-splitter' },
  { label: 'use-mask', link: '/hooks/use-mask' },
  { label: 'use-roving-index', link: '/hooks/use-roving-index' },
  { label: 'use-horizontal-collapse', link: '/hooks/use-horizontal-collapse' },
]

const HOOKS_STATE_MANAGEMENT_PAGES: MdxNavItem[] = [
  { label: 'use-counter', link: '/hooks/use-counter' },
  { label: 'use-debounced-state', link: '/hooks/use-debounced-state' },
  { label: 'use-debounced-value', link: '/hooks/use-debounced-value' },
  { label: 'use-debounced-callback', link: '/hooks/use-debounced-callback' },
  { label: 'use-throttled-state', link: '/hooks/use-throttled-state' },
  { label: 'use-throttled-value', link: '/hooks/use-throttled-value' },
  { label: 'use-throttled-callback', link: '/hooks/use-throttled-callback' },
  { label: 'use-disclosure', link: '/hooks/use-disclosure' },
  { label: 'use-id', link: '/hooks/use-id' },
  { label: 'use-input-state', link: '/hooks/use-input-state' },
  { label: 'use-list-state', link: '/hooks/use-list-state' },
  { label: 'use-local-storage', link: '/hooks/use-local-storage' },
  { label: 'use-session-storage', link: '/hooks/use-session-storage' },
  { label: 'use-previous', link: '/hooks/use-previous' },
  { label: 'use-queue', link: '/hooks/use-queue' },
  { label: 'use-set-state', link: '/hooks/use-set-state' },
  { label: 'use-toggle', link: '/hooks/use-toggle' },
  { label: 'use-uncontrolled', link: '/hooks/use-uncontrolled' },
  { label: 'use-validated-state', link: '/hooks/use-validated-state' },
  { label: 'use-pagination', link: '/hooks/use-pagination' },
  { label: 'use-state-history', link: '/hooks/use-state-history' },
  { label: 'use-map', link: '/hooks/use-map' },
  { label: 'use-set', link: '/hooks/use-set' },
  { label: 'use-selection', link: '/hooks/use-selection' },
]

const HOOKS_UTILITIES_PAGES: MdxNavItem[] = [
  { label: 'use-browser-language', link: '/hooks/use-browser-language' },
  { label: 'use-clipboard', link: '/hooks/use-clipboard' },
  { label: 'use-countdown', link: '/hooks/use-countdown' },
  { label: 'use-document-title', link: '/hooks/use-document-title' },
  { label: 'use-document-visibility', link: '/hooks/use-document-visibility' },
  { label: 'use-eye-dropper', link: '/hooks/use-eye-dropper' },
  { label: 'use-favicon', link: '/hooks/use-favicon' },
  { label: 'use-hash', link: '/hooks/use-hash' },
  { label: 'use-headroom', link: '/hooks/use-headroom' },
  { label: 'use-scroll-direction', link: '/hooks/use-scroll-direction' },
  { label: 'use-idle', link: '/hooks/use-idle' },
  { label: 'use-interval', link: '/hooks/use-interval' },
  { label: 'use-merged-ref', link: '/hooks/use-merged-ref' },
  { label: 'use-network', link: '/hooks/use-network' },
  { label: 'use-os', link: '/hooks/use-os' },
  { label: 'use-page-leave', link: '/hooks/use-page-leave' },
  { label: 'use-text-selection', link: '/hooks/use-text-selection' },
  { label: 'use-timeout', link: '/hooks/use-timeout' },
  { label: 'use-fetch', link: '/hooks/use-fetch' },
]

const HOOKS_LIFECYCLE_PAGES: MdxNavItem[] = [
  { label: 'use-did-update', link: '/hooks/use-did-update' },
  { label: 'use-force-update', link: '/hooks/use-force-update' },
  { label: 'use-isomorphic-effect', link: '/hooks/use-isomorphic-effect' },
  { label: 'use-logger', link: '/hooks/use-logger' },
  { label: 'use-shallow-effect', link: '/hooks/use-shallow-effect' },
  { label: 'use-mounted', link: '/hooks/use-mounted' },
  { label: 'use-is-first-render', link: '/hooks/use-is-first-render' },
]

const CHARTS_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/charts/getting-started' },
  { label: 'AreaChart', link: '/charts/area-chart' },
  { label: 'BarChart', link: '/charts/bar-chart' },
  { label: 'BarsList', link: '/charts/bars-list' },
  { label: 'BubbleChart', link: '/charts/bubble-chart' },
  { label: 'CompositeChart', link: '/charts/composite-chart' },
  { label: 'CandlestickChart', link: '/charts/candlestick-chart' },
  { label: 'DonutChart', link: '/charts/donut-chart' },
  { label: 'FunnelChart', link: '/charts/funnel-chart' },
  { label: 'Heatmap', link: '/charts/heatmap' },
  { label: 'GaugeChart', link: '/charts/gauge-chart' },
  { label: 'LineChart', link: '/charts/line-chart' },
  { label: 'MatrixChart', link: '/charts/matrix-chart' },
  { label: 'PieChart', link: '/charts/pie-chart' },
  { label: 'RadarChart', link: '/charts/radar-chart' },
  { label: 'RadialBarChart', link: '/charts/radial-bar-chart' },
  { label: 'SankeyChart', link: '/charts/sankey-chart' },
  { label: 'ScatterChart', link: '/charts/scatter-chart' },
  { label: 'Sparkline', link: '/charts/sparkline' },
  { label: 'Treemap', link: '/charts/treemap' },
  { label: 'WaffleChart', link: '/charts/waffle-chart' },
]

const SCHEDULE_PAGES: MdxNavItem[] = [
  { label: 'Getting started', link: '/schedule/getting-started' },
  { label: 'Schedule', link: '/schedule/schedule' },
  { label: 'DayView', link: '/schedule/day-view' },
  { label: 'WeekView', link: '/schedule/week-view' },
  { label: 'MonthView', link: '/schedule/month-view' },
  { label: 'YearView', link: '/schedule/year-view' },
  { label: 'MobileMonthView', link: '/schedule/mobile-month-view' },
  { label: 'ResourcesDayView', link: '/schedule/resources-day-view' },
  { label: 'ResourcesWeekView', link: '/schedule/resources-week-view' },
  { label: 'ResourcesMonthView', link: '/schedule/resources-month-view' },
  { label: 'ResourcesSchedule', link: '/schedule/resources-schedule' },
  { label: 'Recurring events', link: '/schedule/recurring-events' },
  { label: 'Events data', link: '/schedule/events-data' },
]

export const MDX_NAV_DATA: MdxNavCategory[] = [
  {
    category: 'Getting started',
    groups: [
      {
        title: 'Overview',
        pages: [
          { label: 'Getting started', link: '/getting-started' },
          { label: 'AI tools', link: '/guides/ai-tools' },
          { label: 'Browser support', link: '/browser-support' },
          { label: 'Contributing to Mantine', link: '/contribute' },
          { label: 'About Mantine', link: '/about' },
          { label: 'Support', link: '/support' },
        ],
      },
      {
        title: 'Styles',
        pages: [
          { label: 'Style props', link: '/styles/style-props' },
          { label: 'Polymorphic components', link: '/guides/polymorphic' },
        ],
      },
      {
        title: 'Framework guides',
        pages: [
          { label: 'Usage with Nuxt', link: '/guides/nuxt' },
          { label: 'Usage with Vite', link: '/guides/vite' },
          { label: 'Usage with Vue Router', link: '/guides/vue-router' },
          { label: 'Without framework', link: '/guides/without-framework' },
        ],
      },
      {
        title: 'Integrations',
        pages: [
          { label: 'Usage with Storybook', link: '/guides/storybook' },
          { label: 'Usage with TypeScript', link: '/guides/typescript' },
          { label: 'Usage with JavaScript', link: '/guides/javascript' },
          { label: 'Testing with Jest', link: '/guides/jest' },
          { label: 'Testing with Vitest', link: '/guides/vitest' },
          { label: 'oxc-config-mantine', link: '/guides/oxc-config-mantine' },
          { label: 'Icon libraries', link: '/guides/icons' },
        ],
      },
      {
        title: 'Showcases',
        pages: [
          { label: 'All showcases', link: '/showcases' },
          { label: 'Restaurant QR menu', link: '/showcases/restaurant-qr-menu' },
        ],
      },
    ],
  },

  {
    category: 'Components',
    groups: [
      { title: 'Layout', pages: LAYOUT_PAGES },
      { title: 'Inputs', pages: INPUTS_PAGES },
      { title: 'Combobox', pages: COMBOBOX_PAGES },
      { title: 'Buttons', pages: BUTTONS_PAGES },
      { title: 'Navigation', pages: NAVIGATION_PAGES },
      { title: 'Feedback', pages: FEEDBACK_PAGES },
      { title: 'Overlays', pages: OVERLAYS_PAGES },
      { title: 'Data display', pages: DATA_DISPLAY_PAGES },
      { title: 'Typography', pages: TYPOGRAPHY_PAGES },
      { title: 'Miscellaneous', pages: MISCELLANEOUS_PAGES },
    ],
  },
  {
    category: 'Hooks',
    groups: [
      { title: 'UI and Dom', pages: HOOKS_UI_AND_DOM_PAGES },
      { title: 'State management', pages: HOOKS_STATE_MANAGEMENT_PAGES },
      { title: 'Utilities', pages: HOOKS_UTILITIES_PAGES },
      { title: 'Lifecycle', pages: HOOKS_LIFECYCLE_PAGES },
    ],
  },
  {
    category: 'Dates',
    groups: [{ title: 'Dates', pages: DATES_PAGES }],
  },
  {
    category: 'Charts',
    groups: [{ title: 'Charts', pages: CHARTS_PAGES }],
  },
  {
    category: 'Schedule',
    groups: [{ title: 'Schedule', pages: SCHEDULE_PAGES }],
  },
  {
    category: 'Form',
    groups: [{ title: 'Form', pages: FORM_PAGES }],
  },
  {
    category: 'WhatsApp inbox',
    groups: [{ title: 'WhatsApp inbox', pages: WHATSAPP_INBOX_PAGES }],
  },
  {
    category: 'File manager',
    groups: [{ title: 'File manager', pages: FILE_MANAGER_PAGES }],
  },
  {
    category: 'Kanban',
    groups: [{ title: 'Kanban', pages: KANBAN_PAGES }],
  },
  {
    category: 'Gantt',
    groups: [{ title: 'Gantt', pages: GANTT_PAGES }],
  },
  {
    category: 'PDF viewer',
    groups: [{ title: 'PDF viewer', pages: PDF_VIEWER_PAGES }],
  },
  {
    category: 'Diagram',
    groups: [{ title: 'Diagram', pages: DIAGRAM_PAGES }],
  },
  {
    category: 'Emoji',
    groups: [{ title: 'Emoji', pages: EMOJI_PAGES }],
  },
  {
    category: 'Extensions',
    groups: [{ title: 'Other extensions', pages: OTHER_EXTENSIONS_PAGES }],
  },
]

export const FLAT_MDX_NAV_DATA: MdxNavItem[] = MDX_NAV_DATA.flatMap((c) =>
  c.groups.flatMap((g) => g.pages),
)
