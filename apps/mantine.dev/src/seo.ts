import type { Frontmatter } from './types'

export const SITE_NAME = 'Mantine Vue'
export const SITE_URL = 'https://mantine-vue.dev'
export const SOCIAL_IMAGE_URL = `${SITE_URL}/og.png`
export const DEFAULT_TITLE = 'Mantine Vue – Vue 3 components and composables'
export const DEFAULT_DESCRIPTION =
  'Build accessible, production-ready Vue 3 applications with customizable components, charts, forms, file management, scheduling, and composables.'

export interface SeoPage {
  path: string
  title: string
  description: string
  source?: string
  /**
   * Route component files (relative to the docs app) rendered for this page. Their CSS is
   * linked in the pre-rendered HTML so the page is styled before JavaScript loads.
   */
  modules?: string[]
}

export function getPageTitle(title?: string) {
  return title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE
}

interface SectionSeo {
  /** Appended to titles when it fits: "Button – Vue component" */
  label?: string
  /** Titles starting with this get a "Vue " prefix instead: "Vue diagram connectors…" */
  prefix?: RegExp
  /** Replaces generic "Getting started" titles: "Vue scheduler: getting started" */
  gettingStarted?: string
  /** Sentence appended to short descriptions; `{package}` is replaced with the package name */
  details: string
}

const COMPONENT_DETAILS =
  'Vue 3 component from {package} with TypeScript, dark theme and Styles API support.'
const GETTING_STARTED_DETAILS = 'Installation and setup steps for Vue 3 and TypeScript projects.'

const SECTION_SEO: Record<string, SectionSeo> = {
  core: { label: 'Vue component', details: COMPONENT_DETAILS },
  x: { label: 'Vue component', details: COMPONENT_DETAILS },
  dates: { label: 'Vue component', gettingStarted: 'Vue date pickers', details: COMPONENT_DETAILS },
  charts: {
    label: 'Vue chart component',
    gettingStarted: 'Vue charts',
    details: 'Vue 3 chart component from {package} with TypeScript and dark theme support.',
  },
  hooks: {
    label: 'Vue 3 composable',
    details: 'Vue 3 composable from {package}, written in TypeScript.',
  },
  form: {
    label: 'Vue form library',
    details: 'Part of {package}, a Vue 3 form library with validation and TypeScript support.',
  },
  emoji: {
    label: 'Vue emoji picker',
    gettingStarted: 'Vue emoji picker',
    details: COMPONENT_DETAILS,
  },
  schedule: {
    label: 'Vue scheduler',
    gettingStarted: 'Vue scheduler',
    details: 'Part of {package}, a Vue 3 calendar scheduler with day, week and month views.',
  },
  'whatsapp-inbox': {
    label: 'Vue WhatsApp inbox',
    gettingStarted: 'Vue WhatsApp inbox',
    details: 'Part of {package}, a Vue 3 WhatsApp-style inbox UI.',
  },
  diagram: {
    label: 'Vue diagram editor',
    prefix: /^Diagram\b/,
    details: 'Part of {package}, an interactive Vue 3 diagram and flowchart editor.',
  },
  'file-manager': {
    label: 'Vue file manager',
    prefix: /^File manager\b/,
    details: 'Part of {package}, a Vue 3 file manager component.',
  },
  kanban: {
    label: 'Vue Kanban board',
    prefix: /^Kanban\b/,
    details: 'Part of {package}, a Vue 3 Kanban board component.',
  },
  gantt: {
    label: 'Vue Gantt chart',
    details: 'Part of {package}, a Vue 3 Gantt chart component.',
  },
  'pdf-viewer': {
    label: 'Vue PDF viewer',
    details: 'Part of {package}, a Vue 3 PDF viewer and editor.',
  },
  guides: {
    details: 'Mantine Vue provides 100+ Vue 3 components and composables with TypeScript support.',
  },
}

const MAX_TITLE_LENGTH = 60
const MIN_DESCRIPTION_LENGTH = 110
const MAX_DESCRIPTION_LENGTH = 160

/** "use-local-storage" → "useLocalStorage" */
function toCamelCase(value: string) {
  return value.replace(/-(\w)/g, (_, character: string) => character.toUpperCase())
}

function ensureSentence(value: string) {
  const trimmed = value.trim()
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`
}

function getSeoTitle(title: string, config: SectionSeo) {
  if (config.gettingStarted && /getting started/i.test(title)) {
    return `${config.gettingStarted}: getting started`
  }

  if (/\bvue\b/i.test(title)) {
    return title
  }

  if (config.prefix?.test(title)) {
    return `Vue ${title.charAt(0).toLowerCase()}${title.slice(1)}`
  }

  const labeled = config.label ? `${title} – ${config.label}` : title
  return getPageTitle(labeled).length <= MAX_TITLE_LENGTH ? labeled : title
}

export function getSeoMeta(page: Pick<Frontmatter, 'title' | 'slug' | 'description' | 'package'>) {
  const section = page.slug.split('/').filter(Boolean)
  const config = section.length > 1 ? SECTION_SEO[section[0]] : undefined
  const pageTitle = page.title.startsWith('use-') ? toCamelCase(page.title) : page.title
  const description = page.description ? ensureSentence(page.description) : DEFAULT_DESCRIPTION

  if (!config) {
    return { title: pageTitle, description }
  }

  const isGettingStarted = /getting started/i.test(page.title)
  const details = (isGettingStarted ? GETTING_STARTED_DETAILS : config.details).replace(
    '{package}',
    page.package ?? SITE_NAME,
  )
  const extended = `${description} ${details}`

  return {
    title: getSeoTitle(pageTitle, config),
    description:
      description.length < MIN_DESCRIPTION_LENGTH && extended.length <= MAX_DESCRIPTION_LENGTH
        ? extended
        : description,
  }
}

export function getCanonicalUrl(path: string) {
  const normalizedPath = path === '/' ? '/' : `/${path.replace(/^\/+|\/+$/g, '')}`
  return new URL(normalizedPath, SITE_URL).toString()
}

export function getStructuredData(page: SeoPage) {
  const url = getCanonicalUrl(page.path)

  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: page.title,
    description: page.description,
    url,
    mainEntityOfPage: url,
    isPartOf: {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_URL,
    },
    about: {
      '@type': 'SoftwareSourceCode',
      name: SITE_NAME,
      codeRepository: 'https://github.com/mantine-vue/mantine-vue',
      programmingLanguage: ['TypeScript', 'Vue'],
      license: 'https://opensource.org/license/mit',
    },
  }
}
