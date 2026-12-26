import { getCurrentScope, onScopeDispose, ref } from 'vue'
import type { PdfCore } from './create-core'
import type { PdfTextReader } from './create-search'
import type { PdfView } from './create-view'

/** Reads the document aloud with the voices of the browser. */
export function createPdfSpeech(core: PdfCore, view: PdfView, text: PdfTextReader) {
  const isSpeaking = ref(false)
  let run = 0

  const isSupported = () =>
    typeof window !== 'undefined' && 'speechSynthesis' in window && core.can('copy')

  function stop() {
    run += 1
    isSpeaking.value = false

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }

  const speak = (part: string, language?: string) =>
    new Promise<void>((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(part)

      if (language) {
        utterance.lang = language
      }

      utterance.onend = () => resolve()
      utterance.onerror = (event) =>
        event.error === 'canceled' || event.error === 'interrupted'
          ? resolve()
          : reject(new Error(event.error))
      window.speechSynthesis.speak(utterance)
    })

  async function start() {
    if (!isSupported()) {
      return
    }

    stop()

    const id = (run += 1)
    const language = core.file.value?.metadata?.language

    isSpeaking.value = true

    try {
      for (let index = view.pageIndex.value; index < core.pages.value.length; index += 1) {
        const { text: content } = await text.getPageText(core.pages.value[index]!)
        // Browsers stop in the middle of long texts.
        const parts = content.replace(/\s+/g, ' ').match(/[^.!?。؟]+[.!?。؟]*\s*/g) ?? []

        if (id !== run) {
          return
        }

        if (index !== view.pageIndex.value) {
          view.goTo(index, { remember: false })
        }

        for (const part of parts) {
          if (part.trim()) {
            await speak(part, language)
          }

          if (id !== run) {
            return
          }
        }
      }
    } catch (error) {
      core.fail(error)
    } finally {
      if (id === run) {
        isSpeaking.value = false
      }
    }
  }

  core.events.on('close', stop)

  if (getCurrentScope()) {
    onScopeDispose(stop)
  }

  return {
    isSpeaking,
    isSupported,
    start,
    stop,
    toggle: () => (isSpeaking.value ? stop() : start()),
  }
}

export type PdfSpeech = ReturnType<typeof createPdfSpeech>
