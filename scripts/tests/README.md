# Measuring the Vitest suite

Run `yarn test:perf` from the repository root. It runs the same files and assertions as
`yarn test` and lists the five slowest files for test execution, collection, and environment
setup. GitHub Actions writes the same report to each shard's job summary.

Use elapsed time to compare runs. Worker timings overlap, so adding them overstates elapsed
time. Compare the same revision, Node version, worker count, and set of tests on the same
machine. Keep other builds idle and compare the median of several runs.

This PowerShell example enforces a local two-minute budget for one run.

```powershell
$previous = $env:TEST_MAX_SECONDS
try {
  $env:TEST_MAX_SECONDS = '120'
  yarn test:perf
} finally {
  $env:TEST_MAX_SECONDS = $previous
}
```

The budget applies to one Vitest invocation. It returns a failing exit status **after**
all tests finish. Leave it unset for reporting only. A full-suite budget and an individual
CI shard budget need separate baselines.

For an order-dependence check, run `yarn test --sequence.shuffle --sequence.seed=14076`.
Use the same seed to reproduce a failure. Keep file isolation enabled.
