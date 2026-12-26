export interface PdfQueueJob {
  /** Smaller numbers run first. */
  priority: () => number

  /** Runs the work. Called at most once. */
  run: () => Promise<unknown>
}

/** Runs jobs in the order of their priority, which may change while they wait. */
export function createQueue(limit = 2) {
  const waiting = new Set<PdfQueueJob>()
  let running = 0

  function next() {
    while (running < limit && waiting.size > 0) {
      const job = [...waiting].reduce((first, item) =>
        item.priority() < first.priority() ? item : first,
      )

      waiting.delete(job)
      running += 1
      job
        .run()
        .catch(() => {})
        .finally(() => {
          running -= 1
          next()
        })
    }
  }

  return {
    /** Returns a function that takes the job back as long as it did not start. */
    add(job: PdfQueueJob) {
      waiting.add(job)
      // Jobs that are added together are sorted first.
      queueMicrotask(next)

      return () => {
        waiting.delete(job)
      }
    },
  }
}

export type PdfQueue = ReturnType<typeof createQueue>

/** Keeps finished pictures of pages up to a number of pixels. The oldest are dropped first. */
export function createCanvasCache(getMaxPixels: () => number) {
  const entries = new Map<string, HTMLCanvasElement>()
  const getSize = (canvas: HTMLCanvasElement) => canvas.width * canvas.height
  let size = 0

  const drop = (key: string, release = true) => {
    const canvas = entries.get(key)

    if (canvas) {
      entries.delete(key)
      size -= getSize(canvas)

      // Browsers free the memory of a canvas late, unless it is empty.
      if (release) {
        canvas.width = 0
        canvas.height = 0
      }
    }
  }

  return {
    /** Takes a picture out of the cache, as a canvas can only be at one place of the page. */
    take(key: string) {
      const canvas = entries.get(key)

      drop(key, false)

      return canvas
    },

    put(key: string, canvas: HTMLCanvasElement) {
      drop(key)

      if (canvas.width === 0) {
        return
      }

      entries.set(key, canvas)
      size += getSize(canvas)

      for (const oldest of entries.keys()) {
        if (size <= getMaxPixels()) {
          break
        }

        drop(oldest)
      }
    },

    clear() {
      ;[...entries.keys()].forEach((key) => drop(key))
    },
    get pixels() {
      return size
    },
  }
}

export type PdfCanvasCache = ReturnType<typeof createCanvasCache>
