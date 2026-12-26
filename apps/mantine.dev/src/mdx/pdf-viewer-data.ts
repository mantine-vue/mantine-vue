import type { Frontmatter } from '@/types'

const PACKAGE = '@mantine-vue/pdf-viewer'

export const PDF_VIEWER_MDX_DATA: Record<string, Frontmatter> = {
  PdfGettingStarted: {
    title: 'Getting started with the Vue PDF viewer',
    package: PACKAGE,
    slug: '/pdf-viewer/getting-started',
    description:
      'Install the Mantine Vue PDF viewer, set up its worker and show a PDF document in a Vue 3 or Nuxt application.',
    docs: 'pdf-viewer/getting-started.mdx',
    searchTags: 'vue pdf viewer, vue 3 pdf, nuxt pdf, installation, worker, vite',
  },
  PdfViewer: {
    title: 'PdfViewer component',
    package: PACKAGE,
    slug: '/pdf-viewer/pdf-viewer',
    props: ['PdfViewer'],
    styles: ['PdfViewer'],
    description:
      'Vue 3 PDF viewer component with controlled view, modes, search, events, slots and methods.',
    source: '@mantine-vue/pdf-viewer/src/components/PdfViewer/PdfViewer.vue',
    docs: 'pdf-viewer/pdf-viewer.mdx',
    searchTags: 'pdf viewer component, props, events, slots, zoom, thumbnails, search',
  },
  PdfAnnotations: {
    title: 'PDF annotations and comments',
    package: PACKAGE,
    slug: '/pdf-viewer/annotations',
    description:
      'Highlight, draw, comment, stamp and measure in PDF documents, with replies, mentions, XFDF and an API for Vue.',
    docs: 'pdf-viewer/annotations.mdx',
    searchTags: 'annotations, comments, highlight, stamps, ink, measure, xfdf, mentions',
  },
  PdfForms: {
    title: 'PDF forms and form designer',
    package: PACKAGE,
    slug: '/pdf-viewer/forms',
    description:
      'Fill in PDF forms and design them by drag and drop, with validation, calculations, conditions and data exports.',
    docs: 'pdf-viewer/forms.mdx',
    searchTags: 'pdf forms, form designer, fields, validation, calculation, fdf, xfdf',
  },
  PdfSignatures: {
    title: 'PDF signatures',
    package: PACKAGE,
    slug: '/pdf-viewer/signatures',
    description:
      'Drawn, typed and uploaded signatures, digital signatures with certificates, and their verification in Vue 3.',
    docs: 'pdf-viewer/signatures.mdx',
    searchTags: 'signature, digital signature, certificate, pades, initials, verify, timestamp',
  },
  PdfPages: {
    title: 'Organizing PDF pages',
    package: PACKAGE,
    slug: '/pdf-viewer/pages',
    description:
      'Reorder, rotate, crop, insert, merge and split PDF pages, and add page numbers, Bates numbers and watermarks.',
    docs: 'pdf-viewer/pages.mdx',
    searchTags: 'pages, merge, split, reorder, crop, watermark, bates, header, footer',
  },
  PdfEditing: {
    title: 'Editing PDF content',
    package: PACKAGE,
    slug: '/pdf-viewer/editing',
    description:
      'Change text and images of a PDF, recognize text on scans, and edit its outline, links and metadata.',
    docs: 'pdf-viewer/editing.mdx',
    searchTags: 'edit pdf, text, images, ocr, scan, metadata, outline, bookmarks, compress',
  },
  PdfSecurity: {
    title: 'PDF security and redaction',
    package: PACKAGE,
    slug: '/pdf-viewer/security',
    description:
      'Permissions, permanent redaction, encryption, sanitizing and audit logs for PDF documents, and what belongs on a server.',
    docs: 'pdf-viewer/security.mdx',
    searchTags:
      'security, redaction, password, encryption, permissions, sanitize, audit log, csp, privacy',
  },
  PdfImportExport: {
    title: 'PDF export and printing',
    package: PACKAGE,
    slug: '/pdf-viewer/import-export',
    description:
      'Save, download, flatten and print PDF documents, export pages as images, and restore unsaved changes.',
    docs: 'pdf-viewer/import-export.mdx',
    searchTags: 'export, download, print, images, attachments, drafts, flatten',
  },
  PdfBackend: {
    title: 'PDF backend and collaboration',
    package: PACKAGE,
    slug: '/pdf-viewer/backend',
    description:
      'Connect the Vue PDF viewer to a server for versions, autosave, real-time collaboration and conversion.',
    docs: 'pdf-viewer/backend.mdx',
    searchTags: 'backend, collaboration, websocket, versions, autosave, conversion, etag, worker',
  },
  UsePdfViewer: {
    title: 'use-pdf-viewer',
    package: PACKAGE,
    slug: '/pdf-viewer/use-pdf-viewer',
    description:
      'Vue composable with the logic of the PDF viewer for your own interface, with plugins and replaceable engines.',
    source: '@mantine-vue/pdf-viewer/src/composables/use-pdf-viewer.ts',
    docs: 'pdf-viewer/use-pdf-viewer.mdx',
    searchTags: 'composable, headless, controller, plugin, engine, usePdfViewer',
  },
  PdfCustomization: {
    title: 'PDF viewer customization',
    package: PACKAGE,
    slug: '/pdf-viewer/customization',
    description:
      'Customize the toolbar, menus, shortcuts, layout, slots, icons and styles of the Vue PDF viewer.',
    docs: 'pdf-viewer/customization.mdx',
    searchTags: 'toolbar, custom actions, slots, styles, layout, icons, theme',
  },
  PdfComponents: {
    title: 'PDF comparison, tabs and single pages',
    package: PACKAGE,
    slug: '/pdf-viewer/components',
    props: ['PdfCompare', 'PdfWorkspace', 'PdfPage', 'PdfSignaturePad'],
    styles: ['PdfCompare', 'PdfWorkspace', 'PdfPage', 'PdfSignaturePad'],
    description:
      'Compare two PDF documents, open several in tabs, show single pages and draw signatures with Vue 3 components.',
    docs: 'pdf-viewer/components.mdx',
    searchTags: 'compare, diff, tabs, workspace, thumbnail, preview, signature pad',
  },
  PdfAccessibility: {
    title: 'PDF viewer accessibility and mobile',
    package: PACKAGE,
    slug: '/pdf-viewer/accessibility',
    description:
      'Keyboard shortcuts, screen readers, small screens, translations and right to left in the Vue PDF viewer.',
    docs: 'pdf-viewer/accessibility.mdx',
    searchTags: 'accessibility, keyboard, wcag, mobile, touch, rtl, translation, i18n',
  },
  PdfPerformance: {
    title: 'PDF viewer performance',
    package: PACKAGE,
    slug: '/pdf-viewer/performance',
    description:
      'How the Vue PDF viewer handles large documents, with measurements, range requests, caching and workers.',
    docs: 'pdf-viewer/performance.mdx',
    searchTags: 'performance, large pdf, range requests, virtualization, cache, memory, worker',
  },
  PdfExamples: {
    title: 'PDF viewer examples',
    package: PACKAGE,
    slug: '/pdf-viewer/examples',
    description:
      'PDF viewer examples for contracts, healthcare, finance, engineering, ERP and government, with the tasks of your application.',
    docs: 'pdf-viewer/examples.mdx',
    searchTags: 'examples, legal, contract, healthcare, finance, engineering, erp, government',
  },
  PdfSupport: {
    title: 'PDF viewer browsers, licenses and troubleshooting',
    package: PACKAGE,
    slug: '/pdf-viewer/support',
    description:
      'Browser support, licenses of dependencies and solutions for common problems of the Vue PDF viewer.',
    docs: 'pdf-viewer/support.mdx',
    searchTags: 'troubleshooting, browser support, license, dependencies, errors, cors',
  },
  PdfFeatures: {
    title: 'PDF viewer features and limitations',
    package: PACKAGE,
    slug: '/pdf-viewer/features',
    description:
      'All features of the Vue PDF viewer, what needs a service of your own, and known limitations.',
    docs: 'pdf-viewer/features.mdx',
    searchTags: 'features, limitations, comparison, requirements',
  },
}
