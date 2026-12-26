import { onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'
import { useFullscreenDocument } from '@mantine-vue/hooks'

/**
 * State of the full screen mode. The viewer fills the window with CSS, and the whole page fills the
 * screen. With only the viewer on the screen, browsers would hide its menus and dialogs, which
 * render in portals. Where a browser does not allow it, the viewer still fills the window.
 */
export function usePdfFullscreen(initial = false) {
  const fullscreen = ref(initial)
  const page = useFullscreenDocument()

  /** Whether the page is on the full screen because of this viewer, not the application. */
  let isOwner = false

  async function leave() {
    if (isOwner && page.fullscreen.value) {
      isOwner = false
      await page.toggle()
    }
  }

  async function enter() {
    if (document.fullscreenElement) {
      return
    }

    isOwner = true

    try {
      await page.toggle()
    } catch {
      // Browsers only allow it right after a click or a key.
      isOwner = false
    }

    if (!fullscreen.value) {
      await leave()
    }
  }

  const sync = () => (fullscreen.value ? enter() : leave())

  watch(fullscreen, sync, { flush: 'post' })
  watch(page.fullscreen, (active) => {
    if (!active && isOwner) {
      isOwner = false
      fullscreen.value = false
    }
  })

  onMounted(() => {
    if (fullscreen.value) {
      void sync()
    }
  })
  onDeactivated(() => {
    fullscreen.value = false
  })
  onBeforeUnmount(() => {
    fullscreen.value = false
    void leave()
  })

  return fullscreen
}
