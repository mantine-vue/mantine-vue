import { MDX_DATA } from '../src/mdx/mdx-data'
import { DEFAULT_DESCRIPTION, getSeoMeta } from '../src/seo'
import type { SeoPage } from '../src/seo'

const customPages: SeoPage[] = [
  {
    path: '/',
    title: 'Mantine Vue – Vue 3 components and composables',
    description: DEFAULT_DESCRIPTION,
    source: 'src/pages/HomePage.vue',
    modules: ['src/pages/HomePage.vue'],
  },
  {
    path: '/app-shell',
    title: 'AppShell examples',
    description:
      'Explore responsive application shell layouts built with the Mantine Vue AppShell component.',
    source: 'src/app-shell-examples',
    modules: ['src/app-shell-examples/AppShellPage.vue'],
  },
  {
    path: '/showcases',
    title: 'Showcases',
    description:
      'Production-style applications built entirely with Mantine Vue core and extension components.',
    source: 'src/showcases/ShowcasesPage.vue',
    modules: ['src/showcases/ShowcasesPage.vue'],
  },
  {
    path: '/showcases/restaurant-qr-menu',
    title: 'Restaurant QR Menu showcase',
    description:
      'A mobile-first, bilingual (English / Arabic) restaurant QR menu with cart, checkout and order tracking built with Mantine Vue.',
    source: 'src/showcases/restaurant-qr-menu',
    modules: [
      'src/showcases/restaurant-qr-menu/RestaurantQrMenuApp.vue',
      'src/showcases/restaurant-qr-menu/views/MenuView.vue',
    ],
  },
  {
    path: '/colors-generator',
    title: 'Colors generator',
    description:
      'Generate a 10-shade Mantine color palette from any base color, preview it on Mantine Vue components and copy the theme code.',
    source: 'src/pages/ColorsGeneratorPage.vue',
    modules: ['src/pages/ColorsGeneratorPage.vue'],
  },
]

export const SEO_PAGES: SeoPage[] = [
  ...Object.values(MDX_DATA).map((page) => ({
    path: page.slug,
    ...getSeoMeta(page),
    source: page.docs ? `src/pages/${page.docs}` : undefined,
    modules: page.docs ? [`src/pages/${page.docs}`] : undefined,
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
