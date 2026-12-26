import type { StylesApiData } from '../types'

const PDF_VIEWER_VARS = {
  '--pdf-accent': 'Controls color of active and selected parts',
  '--pdf-accent-light': 'Controls background of active and selected parts',
  '--pdf-radius': 'Controls `border-radius` of the parts',
}

export const PdfViewerStylesApi: StylesApiData<
  | 'root'
  | 'portal'
  | 'toolbar'
  | 'toolbarGroup'
  | 'toolRow'
  | 'toolGroup'
  | 'hint'
  | 'pageNavigation'
  | 'pageCount'
  | 'zoom'
  | 'zoomValue'
  | 'banner'
  | 'body'
  | 'sidebar'
  | 'panel'
  | 'resizer'
  | 'sidebarContent'
  | 'sidebarTabs'
  | 'panelHeader'
  | 'panelTitle'
  | 'panelBody'
  | 'panelFill'
  | 'panelForm'
  | 'panelFooter'
  | 'main'
  | 'viewport'
  | 'pages'
  | 'page'
  | 'canvas'
  | 'pageError'
  | 'marks'
  | 'textLayer'
  | 'annotations'
  | 'overlay'
  | 'link'
  | 'selection'
  | 'handle'
  | 'textEditor'
  | 'marquee'
  | 'guide'
  | 'ghost'
  | 'crop'
  | 'fieldBox'
  | 'field'
  | 'fieldButton'
  | 'fieldError'
  | 'designField'
  | 'contentObject'
  | 'contentEditor'
  | 'selectionMenu'
  | 'swatch'
  | 'colorTitle'
  | 'colorNone'
  | 'pageList'
  | 'pageItem'
  | 'pageLabel'
  | 'thumbnail'
  | 'outlineList'
  | 'outlineItem'
  | 'outlineToggle'
  | 'outlineTitle'
  | 'outlineMenu'
  | 'listItem'
  | 'listText'
  | 'empty'
  | 'card'
  | 'cardHeader'
  | 'cardIcon'
  | 'cardMeta'
  | 'cardActions'
  | 'quote'
  | 'commentText'
  | 'reply'
  | 'replyActions'
  | 'problems'
  | 'groupTitle'
  | 'searchStatus'
  | 'searchResult'
  | 'propertyRow'
  | 'form'
  | 'organizer'
  | 'organizerHint'
  | 'sizeSlider'
  | 'details'
  | 'results'
  | 'stampGrid'
  | 'stamp'
  | 'signatureGrid'
  | 'savedSignature'
  | 'signatureFonts'
  | 'signaturePreview'
  | 'notices'
  | 'message'
  | 'busy'
  | 'drop'
> = {
  selectors: {
    root: 'Root element',
    portal: 'Menus and dialogs that are rendered outside of the root',
    toolbar: 'First row of the toolbar',
    toolbarGroup: 'Group of controls in the toolbar',
    toolRow: 'Second row with the tools of the mode',
    toolGroup: 'Group of tools',
    hint: 'Explanation of the active tool',
    pageNavigation: 'Page number with its buttons',
    pageCount: 'Number of pages',
    zoom: 'Zoom buttons',
    zoomValue: 'Button with the zoom value',
    banner: 'Message below the toolbar, such as for a draft',
    body: 'Container of the sidebar, pages and panel',
    sidebar: 'Panel at the start',
    panel: 'Panel at the end',
    resizer: 'Edge that changes the width of a panel',
    sidebarContent: 'Content of the sidebar',
    sidebarTabs: 'Tabs of the sidebar',
    panelHeader: 'Header of a panel',
    panelTitle: 'Title of a panel',
    panelBody: 'Content of a panel that scrolls',
    panelFill: 'Content of a panel that fills it',
    panelForm: 'Controls at the top of a panel',
    panelFooter: 'Controls at the bottom of a panel',
    main: 'Container of the pages',
    viewport: 'Area that scrolls',
    pages: 'Container with the size of all pages',
    page: 'Page',
    canvas: 'Drawing of a page',
    pageError: 'Message on a page that cannot be drawn',
    marks: 'Layer with search results',
    textLayer: 'Layer with text that can be selected',
    annotations: 'Layer with annotations',
    overlay: 'Layer with content of the slot `pageOverlay`',
    link: 'Link of the document',
    selection: 'Frame of a selected annotation',
    handle: 'Handle that changes a size',
    textEditor: 'Text field on a page',
    marquee: 'Rectangle that is drawn to select',
    guide: 'Line that shows an alignment',
    ghost: 'Preview of a field that is dragged',
    crop: 'Area that remains after cropping',
    fieldBox: 'Container of a form field',
    field: 'Control of a form field',
    fieldButton: 'Button of a form',
    fieldError: 'Message below a field that is not valid',
    designField: 'Field in the form designer',
    contentObject: 'Text or image that can be edited',
    contentEditor: 'Editor of a text',
    selectionMenu: 'Menu next to a selection',
    swatch: 'Color in the color picker',
    colorTitle: 'Title of a color picker',
    colorNone: 'Button for no color',
    pageList: 'List of thumbnails',
    pageItem: 'Page in the list',
    pageLabel: 'Number below a thumbnail',
    thumbnail: 'Thumbnail',
    outlineList: 'List of bookmarks',
    outlineItem: 'Row of a bookmark',
    outlineToggle: 'Button that opens a bookmark',
    outlineTitle: 'Title of a bookmark',
    outlineMenu: 'Menu button of a bookmark',
    listItem: 'Row of a list in a panel',
    listText: 'Text of a row',
    empty: 'Message of an empty view',
    card: 'Card of a comment, field or signature',
    cardHeader: 'Header of a card',
    cardIcon: 'Icon of a card',
    cardMeta: 'Secondary text of a card',
    cardActions: 'Buttons of a card',
    quote: 'Marked text in a card',
    commentText: 'Text of a comment',
    reply: 'Reply to a comment',
    replyActions: 'Buttons of a reply',
    problems: 'Problems of a signature',
    groupTitle: 'Heading of a group in a list',
    searchStatus: 'Number of results',
    searchResult: 'Search result',
    propertyRow: 'Row of properties',
    form: 'Content of a dialog',
    organizer: 'Grid of pages in the mode `pages`',
    organizerHint: 'Explanation above the grid',
    sizeSlider: 'Control for the size of thumbnails',
    details: 'Details of a document or signature',
    results: 'Results of a step in a dialog',
    stampGrid: 'Grid of stamps',
    stamp: 'Stamp',
    signatureGrid: 'Grid of saved signatures',
    savedSignature: 'Saved signature',
    signatureFonts: 'Choice of handwriting',
    signaturePreview: 'Preview of a typed signature',
    notices: 'Container of messages',
    message: 'Message instead of the pages',
    busy: 'Indicator of a long task',
    drop: 'Area for files that are dragged',
  },
  vars: { root: PDF_VIEWER_VARS, portal: PDF_VIEWER_VARS },
  modifiers: [
    {
      modifier: 'data-compact',
      selector: 'root',
      condition: 'The layout for small screens is used',
    },
    { modifier: 'data-fullscreen', selector: 'root', condition: 'The viewer fills the screen' },
    { modifier: 'data-presenting', selector: 'root', condition: 'The presentation is active' },
    { modifier: 'data-tool', selector: 'viewport', condition: 'Always, name of the active tool' },
    { modifier: 'data-night', selector: 'viewport', condition: '`nightMode` is on' },
    { modifier: 'data-paged', selector: 'viewport', condition: '`scrollMode` is `page`' },
  ],
}

export const PdfPageStylesApi: StylesApiData<'root' | 'canvas' | 'textLayer' | 'error'> = {
  selectors: {
    root: 'Root element',
    canvas: 'Drawing of the page',
    textLayer: 'Text that can be selected',
    error: 'Message when the page cannot be drawn',
  },
  vars: {},
}

export const PdfCompareStylesApi: StylesApiData<
  | 'root'
  | 'toolbar'
  | 'body'
  | 'pages'
  | 'row'
  | 'cell'
  | 'title'
  | 'page'
  | 'mark'
  | 'overlay'
  | 'list'
  | 'change'
  | 'kind'
  | 'message'
> = {
  selectors: {
    root: 'Root element',
    toolbar: 'Row above the pages',
    body: 'Container of the pages and the list',
    pages: 'Area with the pages that scrolls',
    row: 'Row with both versions of a page',
    cell: 'One version of a page',
    title: 'Name of a version',
    page: 'Page',
    mark: 'Changed text on a page',
    overlay: 'Pages that are drawn above each other',
    list: 'List of changes',
    change: 'Change in the list',
    kind: 'Kind of the change',
    message: 'Message instead of the comparison',
  },
  vars: { root: { '--pdf-radius': 'Controls `border-radius` of the parts' } },
}

export const PdfWorkspaceStylesApi: StylesApiData<
  'root' | 'tabs' | 'tab' | 'tabButton' | 'tabName' | 'unsaved' | 'content' | 'empty'
> = {
  selectors: {
    root: 'Root element',
    tabs: 'Row with the tabs',
    tab: 'Tab with its button to close',
    tabButton: 'Button that shows a document',
    tabName: 'Name of a document',
    unsaved: 'Mark of a document with changes',
    content: 'Container of the viewer',
    empty: 'Message without documents',
  },
  vars: {},
}

export const PdfSignaturePadStylesApi: StylesApiData<'root' | 'canvas' | 'line'> = {
  selectors: {
    root: 'Root element',
    canvas: 'Drawing area',
    line: 'Line to write on',
  },
  vars: { root: { '--pdf-pad-height': 'Controls `height` of the drawing area' } },
}
