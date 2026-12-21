import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { dirname, posix, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, type Logger, type Plugin, type ResolvedConfig } from 'vite'
import {
  getCanonicalUrl,
  getPageTitle,
  getStructuredData,
  SITE_NAME,
  SOCIAL_IMAGE_URL,
} from '../src/seo'
import type { SeoPage } from '../src/seo'
import { EXTERNAL_SITEMAP_PAGES, SEO_PAGES } from './seo-pages'

const seoElements =
  /<(title|script)\b[^>]*data-seo="true"[^>]*>[\s\S]*?<\/\1>|<(?:meta|link)\b[^>]*data-seo="true"[^>]*\/?>/gi

function escapeHtml(value: string) {
  return value.replace(/[<>&'"]/g, (character) => {
    const entities: Record<string, string> = {
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      "'": '&#39;',
      '"': '&quot;',
    }

    return entities[character]
  })
}

function escapeXml(value: string) {
  return value.replace(/[<>&'"]/g, (character) => {
    const entities: Record<string, string> = {
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      "'": '&apos;',
      '"': '&quot;',
    }

    return entities[character]
  })
}

function git(cwd: string, args: string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
}

/**
 * Returns a function that gives the last commit date (YYYY-MM-DD) of a source file or
 * folder, relative to the docs app. Returns null when git history is unavailable
 */
function createLastModifiedLookup(appRoot: string, logger: Logger) {
  try {
    if (git(appRoot, ['rev-parse', '--is-shallow-repository']).trim() !== 'false') {
      logger.warn('[seo] Shallow git clone: sitemap.xml is generated without <lastmod>.')
      return null
    }

    const prefix = git(appRoot, ['rev-parse', '--show-prefix']).trim()
    const log = git(appRoot, ['log', '--format=%x00%cI', '--name-only', '--', '.', '../showcase'])
    const dates = new Map<string, string>()

    for (const commit of log.split('\0').slice(1)) {
      const [date, ...files] = commit.split('\n')
      for (const file of files) {
        if (file && !dates.has(file)) {
          dates.set(file, date.slice(0, 10))
        }
      }
    }

    return (source: string) => {
      const target = posix.normalize(`${prefix}${source}`)
      let latest: string | undefined
      for (const [file, date] of dates) {
        if ((file === target || file.startsWith(`${target}/`)) && (!latest || date > latest)) {
          latest = date
        }
      }
      return latest
    }
  } catch (error) {
    logger.warn(`[seo] git is unavailable: sitemap.xml is generated without <lastmod>. ${error}`)
    return null
  }
}

function renderSitemap(appRoot: string, logger: Logger) {
  const getLastModified = createLastModifiedLookup(appRoot, logger)
  const urls = [...SEO_PAGES, ...EXTERNAL_SITEMAP_PAGES]
    .map((page) => {
      const lastModified = page.source && getLastModified?.(page.source)
      const lastmod = lastModified ? `\n    <lastmod>${lastModified}</lastmod>` : ''
      return `  <url>\n    <loc>${escapeXml(getCanonicalUrl(page.path))}</loc>${lastmod}\n  </url>`
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`
}

function renderSeoHead(page: SeoPage) {
  const title = getPageTitle(page.title)
  const canonicalUrl = getCanonicalUrl(page.path)
  const structuredData = JSON.stringify(getStructuredData(page)).replace(/</g, '\\u003c')

  return `<title data-seo="true">${escapeHtml(title)}</title>
    <meta data-seo="true" name="description" content="${escapeHtml(page.description)}" />
    <meta data-seo="true" name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link data-seo="true" rel="canonical" href="${canonicalUrl}" />
    <meta data-seo="true" property="og:site_name" content="${SITE_NAME}" />
    <meta data-seo="true" property="og:type" content="article" />
    <meta data-seo="true" property="og:title" content="${escapeHtml(title)}" />
    <meta data-seo="true" property="og:description" content="${escapeHtml(page.description)}" />
    <meta data-seo="true" property="og:url" content="${canonicalUrl}" />
    <meta data-seo="true" property="og:image" content="${SOCIAL_IMAGE_URL}" />
    <meta data-seo="true" property="og:image:width" content="1200" />
    <meta data-seo="true" property="og:image:height" content="630" />
    <meta data-seo="true" property="og:image:alt" content="Mantine Vue — Build interfaces that feel inevitable." />
    <meta data-seo="true" name="twitter:card" content="summary_large_image" />
    <meta data-seo="true" name="twitter:title" content="${escapeHtml(title)}" />
    <meta data-seo="true" name="twitter:description" content="${escapeHtml(page.description)}" />
    <meta data-seo="true" name="twitter:image" content="${SOCIAL_IMAGE_URL}" />
    <script data-seo="true" id="seo-structured-data" type="application/ld+json">${structuredData}</script>`
}

function renderNotFoundHead() {
  return `<title data-seo="true">${escapeHtml(getPageTitle('Page not found'))}</title>
    <meta data-seo="true" name="description" content="The page you are looking for does not exist or has been moved." />
    <meta data-seo="true" name="robots" content="noindex, follow" />`
}

function replaceSeoHead(indexHtml: string, head: string) {
  const withoutDefaultSeo = indexHtml.replace(seoElements, '')

  if (withoutDefaultSeo === indexHtml) {
    throw new Error('Could not find data-seo elements in the built index.html')
  }

  if (!withoutDefaultSeo.includes('</head>')) {
    throw new Error('Could not find the closing head tag in the built index.html')
  }

  return withoutDefaultSeo.replace('</head>', () => `  ${head}\n  </head>`)
}

const APP_ROOT = '<div id="app"></div>'

function injectAppHtml(html: string, appHtml: string) {
  return appHtml ? html.replace(APP_ROOT, () => `<div id="app">${appHtml}</div>`) : html
}

/**
 * Builds src/entry-server.ts for Node and returns its `render(url)` function, which
 * renders a docs page to HTML with the same components as the browser app.
 */
async function createPageRenderer(config: ResolvedConfig) {
  const outDir = resolve(config.root, 'node_modules/.seo-prerender')

  await build({
    configFile: config.configFile,
    root: config.root,
    mode: config.mode,
    logLevel: 'warn',
    ssr: { noExternal: true },
    build: {
      ssr: 'src/entry-server.ts',
      outDir,
      emptyOutDir: true,
      copyPublicDir: false,
      minify: false,
      rolldownOptions: {
        output: { entryFileNames: '[name].mjs', chunkFileNames: 'chunks/[name]-[hash].mjs' },
      },
    },
  })

  const entry = pathToFileURL(resolve(outDir, 'entry-server.mjs')).href
  const { render } = (await import(entry)) as { render: (url: string) => Promise<string> }
  return render
}

/**
 * Pre-renders every page. A page that fails to render (for example a demo that needs
 * browser APIs) keeps the head-only snapshot and is reported, without failing the build.
 */
async function prerenderPages(config: ResolvedConfig) {
  const render = await createPageRenderer(config)
  const pages = new Map<string, string>()
  const failures: string[] = []

  for (const page of SEO_PAGES) {
    try {
      pages.set(page.path, await render(page.path))
    } catch (error) {
      failures.push(`${page.path}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  if (failures.length === SEO_PAGES.length) {
    throw new Error(`[seo] Pre-rendering failed for every page:\n  ${failures.join('\n  ')}`)
  }

  config.logger.info(`[seo] Pre-rendered ${pages.size} of ${SEO_PAGES.length} pages.`)
  if (failures.length > 0) {
    config.logger.warn(
      `[seo] ${failures.length} pages kept a head-only snapshot:\n  ${failures.join('\n  ')}`,
    )
  }

  return pages
}

async function validateRoutes(appRoot: string) {
  const router = await readFile(resolve(appRoot, 'src/router.ts'), 'utf8')
  const vercel = JSON.parse(await readFile(resolve(appRoot, '../../vercel.json'), 'utf8')) as {
    redirects?: { source: string }[]
  }

  const redirectRoutes = [...router.matchAll(/\{\s*path:\s*'([^']+)',\s*redirect:/g)].map(
    (match) => match[1],
  )
  const pageRoutes = [...router.matchAll(/path:\s*'(\/[^':]*)'/g)]
    .map((match) => match[1])
    .filter((path) => !redirectRoutes.includes(path))

  const snapshotPaths = new Set(SEO_PAGES.map((page) => page.path))
  const serverRedirects = new Set((vercel.redirects ?? []).map((redirect) => redirect.source))

  const problems = [
    ...pageRoutes
      .filter((path) => !snapshotPaths.has(path))
      .map((path) => `${path}: route has no SEO page (add it to MDX_DATA or seo-pages.ts)`),
    ...redirectRoutes
      .filter((path) => !serverRedirects.has(path))
      .map((path) => `${path}: redirect route has no matching redirect in vercel.json`),
  ]

  if (problems.length > 0) {
    throw new Error(`Routes that would return 404 on Vercel:\n  ${problems.join('\n  ')}`)
  }
}

const MANIFEST_FILE = '.vite/seo-manifest.json'

interface ManifestChunk {
  file: string
  css?: string[]
  imports?: string[]
  dynamicImports?: string[]
  isEntry?: boolean
}

type Manifest = Record<string, ManifestChunk>

function getPageAssets(manifest: Manifest, modules: string[]) {
  const css: string[] = []
  const scripts: string[] = []
  const visited = new Set<string>()

  const visit = (key: string) => {
    const chunk = manifest[key]
    if (visited.has(key) || !chunk || chunk.isEntry) {
      return
    }

    visited.add(key)
    chunk.imports?.forEach(visit)
    scripts.push(chunk.file)
    css.push(...(chunk.css ?? []))
  }

  for (const module of modules) {
    if (!manifest[module]) {
      throw new Error(
        `[seo] ${module} is not in the build manifest; check its page in seo-pages.ts`,
      )
    }
    visit(module)
    manifest[module].dynamicImports?.forEach(visit)
  }

  return { css: [...new Set(css)], scripts }
}

const CLASS_SELECTOR = /\.(-?[_a-zA-Z][\w-]*)/g
const SCOPED_ATTRIBUTE = /data-v-[0-9a-f]{8}/g

function filterUsedStylesheets(
  files: string[],
  appHtml: string,
  readCss: (file: string) => string,
) {
  const used = new Set(
    [...appHtml.matchAll(/class="([^"]+)"/g)].flatMap((match) => match[1].split(/\s+/)),
  )
  for (const [attribute] of appHtml.matchAll(SCOPED_ATTRIBUTE)) {
    used.add(attribute)
  }

  return files.filter((file) => {
    const css = readCss(file)
    const selectors = [
      ...[...css.matchAll(CLASS_SELECTOR)].map((match) => match[1]),
      ...[...css.matchAll(SCOPED_ATTRIBUTE)].map((match) => match[0]),
    ].filter((selector) => !selector.startsWith('mantine-'))

    // No class or scoped selectors: cannot tell, keep it.
    return selectors.length === 0 || selectors.some((selector) => used.has(selector))
  })
}

function injectPageAssets(html: string, base: string, assets: ReturnType<typeof getPageAssets>) {
  const isLinked = (file: string) => html.includes(`href="${base}${file}"`)
  const links = [
    ...assets.css
      .filter((file) => !isLinked(file))
      .map((file) => `<link rel="stylesheet" crossorigin href="${base}${file}">`),
    ...assets.scripts
      .filter((file) => !isLinked(file))
      .map((file) => `<link rel="modulepreload" crossorigin href="${base}${file}">`),
  ]

  return links.length > 0
    ? html.replace('</head>', () => `  ${links.join('\n    ')}\n  </head>`)
    : html
}

/**
 * Generates one HTML file per page with route-specific metadata and the pre-rendered
 * page content, so crawlers and link unfurlers get both before JavaScript runs. The
 * Vue application replaces the content when it mounts in the browser.
 */
export function seoSnapshotsPlugin(): Plugin {
  let config: ResolvedConfig

  return {
    name: 'mantine-vue-seo-snapshots',
    apply: (userConfig, env) => env.command === 'build' && !userConfig.build?.ssr,
    config() {
      return { build: { manifest: MANIFEST_FILE } }
    },
    configResolved(resolvedConfig) {
      config = resolvedConfig
    },
    async buildStart() {
      await validateRoutes(config.root)
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: renderSitemap(config.root, config.logger),
      })
    },
    async closeBundle() {
      const outputDirectory = resolve(config.root, config.build.outDir)
      const indexPath = resolve(outputDirectory, 'index.html')
      const indexHtml = await readFile(indexPath, 'utf8')

      if (!indexHtml.includes(APP_ROOT)) {
        throw new Error(`Could not find ${APP_ROOT} in the built index.html`)
      }

      const manifestPath = resolve(outputDirectory, MANIFEST_FILE)
      const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as Manifest
      await rm(manifestPath)
      await rmdir(dirname(manifestPath)).catch(() => {})

      const cssCache = new Map<string, string>()
      const readCss = (file: string) => {
        if (!cssCache.has(file)) {
          cssCache.set(file, readFileSync(resolve(outputDirectory, file), 'utf8'))
        }
        return cssCache.get(file)!
      }

      const renderedPages = await prerenderPages(config)
      const renderPage = (page: SeoPage, html: string) => {
        const appHtml = renderedPages.get(page.path) ?? ''
        if (!appHtml) {
          // Without pre-rendered content there is nothing to style before the app mounts.
          return html
        }

        const assets = getPageAssets(manifest, page.modules ?? [])
        const css = filterUsedStylesheets(assets.css, appHtml, readCss)
        return injectAppHtml(injectPageAssets(html, config.base, { ...assets, css }), appHtml)
      }

      await Promise.all(
        SEO_PAGES.filter((page) => page.path !== '/').map(async (page) => {
          const outputPath = resolve(outputDirectory, `.${page.path}.html`)
          const html = replaceSeoHead(indexHtml, renderSeoHead(page))
          await mkdir(dirname(outputPath), { recursive: true })
          await writeFile(outputPath, renderPage(page, html), 'utf8')
        }),
      )

      const homePage = SEO_PAGES.find((page) => page.path === '/')
      if (homePage) {
        await writeFile(indexPath, renderPage(homePage, indexHtml), 'utf8')
      }

      await writeFile(
        resolve(outputDirectory, '404.html'),
        replaceSeoHead(indexHtml, renderNotFoundHead()),
        'utf8',
      )
    },
  }
}
