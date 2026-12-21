import { MDX_DATA } from '../src/mdx/mdx-data'
import type { SeoPage } from '../src/seo'

const customPages: SeoPage[] = [
  {
    path: '/',
    title: 'Mantine Vue – Vue 3 components and composables',
    description:
      'Build accessible Vue 3 applications with 100+ customizable components and composables, native dark theme support, and a focus on developer experience.',
    source: 'src/pages/HomePage.vue',
  },
  {
    path: '/app-shell',
    title: 'AppShell examples',
    description:
      'Explore responsive application shell layouts built with the Mantine Vue AppShell component.',
    source: 'src/app-shell-examples',
  },
  {
    path: '/showcases',
    title: 'Showcases',
    description:
      'Production-style applications built entirely with Mantine Vue core and extension components.',
    source: 'src/showcases/ShowcasesPage.vue',
  },
  {
    path: '/showcases/restaurant-qr-menu',
    title: 'Restaurant QR Menu showcase',
    description:
      'A mobile-first, bilingual (English / Arabic) restaurant QR menu with cart, checkout and order tracking built with Mantine Vue.',
    source: 'src/showcases/restaurant-qr-menu',
  },
  {
    path: '/colors-generator',
    title: 'Colors generator',
    description: 'Generate accessible color palettes for your Mantine Vue theme.',
    source: 'src/pages/ColorsGeneratorPage.vue',
  },
]

export const SEO_PAGES: SeoPage[] = [
  ...Object.values(MDX_DATA).map(({ slug, title, description, docs }) => ({
    path: slug,
    title,
    description: description!,
    source: docs ? `src/pages/${docs}` : undefined,
  })),
  ...customPages,
].sort((a, b) => a.path.localeCompare(b.path))

/**
 * Pages served by other apps in the same deployment (no snapshot is generated for them),
 * listed so they still appear in the sitemap.
 */
export const EXTERNAL_SITEMAP_PAGES: Pick<SeoPage, 'path' | 'source'>[] = [
  { path: '/showcase', source: '../showcase/src' },
]
