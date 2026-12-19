import {
  computed,
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'

export interface UseCountdownFormatted {
  /** Number of whole days remaining */
  days: number

  /** Number of whole hours remaining (0–23) */
  hours: number

  /** Number of whole minutes remaining (0–59) */
  minutes: number

  /** Number of whole seconds remaining (0–59) */
  seconds: number

  /** Number of remaining milliseconds (0–999) */
  milliseconds: number
}

export interface UseCountdownOptions {
  /** Target date to count down to. Mutually exclusive with `countStart`, clearing it stops the countdown
   * and resets `count` to `countStart`. An invalid date results in `count` of `0`, the countdown does not run
   * and `onComplete` is not called */
  targetDate?: MaybeRefOrGetter<Date | number | string | null | undefined>

  /** Duration in milliseconds to count down from in `countStart` mode,
   * changing it while the countdown is not running resets `count` */
  countStart?: MaybeRefOrGetter<number | undefined>

  /** Tick interval in milliseconds, `1000` by default. In `targetDate` mode ticks are aligned to the target,
   * so `count` starts rounded up to and each tick reports a whole number of intervals before it. Values below `1` are clamped to `1` */
  interval?: MaybeRefOrGetter<number | undefined>

  /** Determines whether the countdown should start automatically,
   * `true` by default in `targetDate` mode, `false` by default in `countStart` mode */
  autoStart?: MaybeRefOrGetter<boolean | undefined>

  /** Called once when the countdown reaches `0` */
  onComplete?: () => void

  /** Called on every tick with the remaining number of milliseconds */
  onTick?: (count: number) => void
}

export interface UseCountdownReturnValue {
  /** Remaining number of milliseconds, never less than `0` */
  count: Readonly<Ref<number>>

  /** Remaining time split into days, hours, minutes, seconds and milliseconds */
  formatted: ComputedRef<UseCountdownFormatted>

  /** `true` while the countdown is running */
  running: Readonly<Ref<boolean>>

  /** Starts the countdown. In `countStart` mode resumes from the current `count`,
   * or restarts from `countStart` if the countdown has already reached `0` */
  start: () => void

  /** Stops the countdown, keeps the current `count` value */
  stop: () => void

  /** Stops the countdown and resets `count` to `countStart`, or to the time remaining until `targetDate` */
  reset: () => void
}

export function formatCountdown(count: number): UseCountdownFormatted {
  return {
    days: Math.floor(count / 86_400_000),
    hours: Math.floor((count / 3_600_000) % 24),
    minutes: Math.floor((count / 60_000) % 60),
    seconds: Math.floor((count / 1000) % 60),
    milliseconds: Math.floor(count % 1000),
  }
}

interface TickGridInput {
  now: number
  end: number
  startedAt: number
  interval: number
  alignToEnd: boolean
}

function positiveModulo(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor
}

function getNextTickDelay({ now, end, startedAt, interval, alignToEnd }: TickGridInput) {
  const gridOrigin = alignToEnd ? end : startedAt
  const toNextGridLine = positiveModulo(gridOrigin - now - 1, interval) + 1
  return Math.max(0, Math.min(end - now, toNextGridLine))
}

function getGridRemaining({ now, end, startedAt, interval, alignToEnd }: TickGridInput) {
  if (now >= end) {
    return 0
  }

  const gridOrigin = alignToEnd ? end : startedAt
  const gridNow = gridOrigin + Math.round((now - gridOrigin) / interval) * interval
  return Math.max(0, end - gridNow)
}

function getTargetTime(targetDate: Date | number | string): number {
  return new Date(targetDate).getTime()
}

export function useCountdown(options: UseCountdownOptions = {}): UseCountdownReturnValue {
  const targetDate = () => toValue(options.targetDate)
  const isTargetMode = () => {
    const value = targetDate()
    return value !== undefined && value !== null
  }
  const interval = () => Math.max(1, toValue(options.interval) ?? 1000)
  const countStart = () => Math.max(0, toValue(options.countStart) ?? 0)
  const autoStart = () => toValue(options.autoStart) ?? isTargetMode()
  const targetTime = () => {
    const value = targetDate()
    return value === undefined || value === null ? null : getTargetTime(value)
  }

  const count = ref(isTargetMode() ? 0 : countStart())
  const running = ref(false)

  let end = 0
  let anchor = 0
  let completed = false
  let timeoutId = -1

  const clearTick = () => {
    if (timeoutId !== -1) {
      window.clearTimeout(timeoutId)
      timeoutId = -1
    }
  }

  const syncToEnd = (nextEnd: number, alignToGrid = false) => {
    const exact = Number.isNaN(nextEnd) ? 0 : Math.max(0, nextEnd - Date.now())
    const step = interval()
    const remaining = alignToGrid ? Math.ceil(exact / step) * step : exact
    end = nextEnd
    count.value = remaining
    return remaining
  }

  const getEnd = (resume: boolean) => {
    const target = targetTime()
    if (target !== null) {
      return target
    }

    const base = resume && count.value > 0 ? count.value : countStart()
    return Date.now() + base
  }

  const getGridInput = (): TickGridInput => ({
    now: Date.now(),
    end,
    startedAt: anchor,
    interval: interval(),
    alignToEnd: isTargetMode(),
  })

  const setRunning = (value: boolean) => {
    running.value = value
    clearTick()
    if (value) {
      timeoutId = window.setTimeout(tick, getNextTickDelay(getGridInput()))
    }
  }

  const complete = () => {
    setRunning(false)
    if (!completed && !Number.isNaN(end)) {
      completed = true
      options.onComplete?.()
    }
  }

  function scheduleAfter(reportedRemaining: number) {
    const nextGridLineAt = end - reportedRemaining + interval()
    const delay = Math.min(end, nextGridLineAt) - Date.now()
    timeoutId = window.setTimeout(tick, Math.max(1, delay))
  }

  function tick() {
    timeoutId = -1
    if (!running.value) {
      return
    }

    const remaining = getGridRemaining(getGridInput())
    count.value = remaining
    options.onTick?.(remaining)

    if (remaining <= 0) {
      complete()
    } else {
      scheduleAfter(remaining)
    }
  }

  const start = () => {
    if (running.value) {
      return
    }

    if (syncToEnd(getEnd(true), isTargetMode()) > 0) {
      anchor = Date.now()
      completed = false
      setRunning(true)
    } else {
      complete()
    }
  }

  const stop = () => {
    if (running.value) {
      syncToEnd(end)
    }
    setRunning(false)
  }

  const reset = () => {
    setRunning(false)
    syncToEnd(getEnd(false))
  }

  const initialize = () => {
    if (autoStart()) {
      start()
    } else {
      reset()
    }

    watch(
      targetTime,
      (target) => {
        if (target === null) {
          reset()
          return
        }

        if (syncToEnd(target, running.value) <= 0) {
          complete()
        } else if (!running.value && autoStart()) {
          start()
        } else if (running.value) {
          // The tick grid follows the new target
          setRunning(true)
        }
      },
      { flush: 'sync' },
    )

    watch(
      countStart,
      () => {
        if (!isTargetMode() && !running.value) {
          syncToEnd(getEnd(false))
        }
      },
      { flush: 'sync' },
    )

    watch(
      interval,
      () => {
        if (running.value) {
          setRunning(true)
        }
      },
      { flush: 'sync' },
    )
  }

  if (getCurrentInstance()) {
    onMounted(initialize)
  } else {
    initialize()
  }

  if (getCurrentScope()) {
    onScopeDispose(clearTick)
  }

  const formatted = computed(() => formatCountdown(count.value))

  return { count, formatted, running, start, stop, reset }
}
