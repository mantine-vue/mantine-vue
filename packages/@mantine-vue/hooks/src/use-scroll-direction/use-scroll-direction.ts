import { onBeforeUnmount, onMounted, readonly, ref, type Ref } from 'vue'
import { useWindowEvent } from '../use-window-event/use-window-event'

export type ScrollDirection = 'up' | 'down' | 'unknown'

function getScrollTop() {
  return window.scrollY || document.documentElement.scrollTop
}

export function useScrollDirection(): Readonly<Ref<ScrollDirection>> {
  const scrollDirection = ref<ScrollDirection>('unknown')
  let lastScrollTop = 0
  let isResizing = false
  let resizeTimer: number | undefined

  const handleScroll = () => {
    const currentScrollTop = getScrollTop()
    const previousScrollTop = lastScrollTop
    lastScrollTop = currentScrollTop

    // Horizontal scrolling and scroll events caused by resizing do not change the direction.
    if (isResizing || currentScrollTop === previousScrollTop) {
      return
    }

    scrollDirection.value = currentScrollTop < previousScrollTop ? 'up' : 'down'
  }

  const handleResize = () => {
    isResizing = true
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(() => {
      isResizing = false
    }, 300)
  }

  onMounted(() => {
    lastScrollTop = getScrollTop()
  })

  useWindowEvent('scroll', handleScroll)
  useWindowEvent('resize', handleResize)

  onBeforeUnmount(() => window.clearTimeout(resizeTimer))

  return readonly(scrollDirection) as Readonly<Ref<ScrollDirection>>
}
