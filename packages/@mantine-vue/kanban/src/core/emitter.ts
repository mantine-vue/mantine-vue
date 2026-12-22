/** Minimal typed event emitter. Listeners run in the order they were added. */
export function createEmitter<TEvents extends object>() {
  const listeners = new Map<keyof TEvents, Set<(payload: any) => void>>()

  return {
    on<TName extends keyof TEvents>(name: TName, listener: (payload: TEvents[TName]) => void) {
      const current = listeners.get(name) ?? new Set()

      current.add(listener)
      listeners.set(name, current)

      return () => {
        current.delete(listener)
      }
    },

    emit<TName extends keyof TEvents>(name: TName, payload: TEvents[TName]) {
      // Copied, since a listener may remove itself.
      ;[...(listeners.get(name) ?? [])].forEach((listener) => listener(payload))
    },

    clear() {
      listeners.clear()
    },
  }
}
