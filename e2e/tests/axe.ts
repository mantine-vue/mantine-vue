import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from '@playwright/test'

const axeSource = readFileSync(
  createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  'utf8',
)

/** Violations of WCAG 2.2 AA on the page. */
export async function getViolations(page: Page) {
  // Colors are wrong halfway through a transition.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))),
  )
  await page.evaluate(axeSource)

  return page.evaluate(async () => {
    const { violations } = await (window as any).axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    })

    return violations.map(({ id, nodes }: any) => ({
      id,
      nodes: nodes
        .slice(0, 4)
        .map((node: any) => `${node.html.slice(0, 200)} ${node.failureSummary}`),
    }))
  })
}
