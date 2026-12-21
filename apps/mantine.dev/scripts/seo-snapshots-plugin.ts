import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, posix, resolve } from 'node:path'
import type { Logger, Plugin, ResolvedConfig } from 'vite'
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

  return withoutDefaultSeo.replace('</head>', `  ${head}\n  </head>`)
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

/**
 * Generates lightweight HTML entry points with route-specific metadata. The
 * Vue application still hydrates in the browser, while crawlers and link
 * unfurlers receive the correct head content before JavaScript runs.
 */
export function seoSnapshotsPlugin(): Plugin {
  let config: ResolvedConfig

  return {
    name: 'mantine-vue-seo-snapshots',
    apply: 'build',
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

      await Promise.all(
        SEO_PAGES.filter((page) => page.path !== '/').map(async (page) => {
          const outputPath = resolve(outputDirectory, `.${page.path}.html`)
          await mkdir(dirname(outputPath), { recursive: true })
          await writeFile(outputPath, replaceSeoHead(indexHtml, renderSeoHead(page)), 'utf8')
        }),
      )

      await writeFile(
        resolve(outputDirectory, '404.html'),
        replaceSeoHead(indexHtml, renderNotFoundHead()),
        'utf8',
      )
    },
  }
}
