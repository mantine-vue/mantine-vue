import { appendFileSync } from 'node:fs'
import { relative } from 'node:path'
import type { Reporter, TestModule } from 'vitest/node'

// Each CI shard reports separately. Set TEST_MAX_SECONDS only on a calibrated runner.
export default class PerformanceReporter implements Reporter {
  private start = 0

  onTestRunStart() {
    this.start = performance.now()
  }

  onTestRunEnd(modules: ReadonlyArray<TestModule>) {
    const elapsed = (performance.now() - this.start) / 1000
    const files = modules.map((file) => ({
      name: relative(process.cwd(), file.moduleId),
      ...file.diagnostic(),
    }))
    function slowest(phase: 'duration' | 'collectDuration' | 'environmentSetupDuration') {
      return files
        .sort((a, b) => b[phase] - a[phase])
        .slice(0, 5)
        .map((file) => `- ${file.name} (${(file[phase] / 1000).toFixed(2)}s)`)
    }
    const summary = [
      `Vitest ran ${modules.length} files in ${elapsed.toFixed(2)}s`,
      '',
      'Slowest files by test duration',
      ...slowest('duration'),
      '',
      'Slowest imports and test collection',
      ...slowest('collectDuration'),
      '',
      'Slowest environment setup',
      ...slowest('environmentSetupDuration'),
      '',
    ].join('\n')
    process.stdout.write(summary)
    if (process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
    }

    const budget = process.env.TEST_MAX_SECONDS
    if (budget !== undefined) {
      const seconds = Number(budget)
      if (!Number.isFinite(seconds) || seconds <= 0) {
        throw new Error('TEST_MAX_SECONDS must be a positive number')
      }
      if (elapsed > seconds) {
        process.stderr.write(
          `Vitest exceeded the ${seconds}s budget by ${(elapsed - seconds).toFixed(2)}s\n`,
        )
        process.exitCode = 1
      }
    }
  }
}
