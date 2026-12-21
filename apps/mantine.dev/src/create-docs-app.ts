import { computed, createApp, h } from 'vue'
import { RouterView, useRoute, type Router } from 'vue-router'
import { DirectionProvider, MantineProvider } from '@mantine-vue/core'
import { CodeHighlightAdapterProvider } from '@mantine-vue/code-highlight'
import { ContextMenuProvider } from '@mantine-vue/contextmenu'
import App from './App.vue'
import { primaryColor, theme } from './theme'
import { docsShikiAdapter } from './code-highlight-adapter'

export function createDocsApp(router: Router) {
  const app = createApp({
    name: 'Root',
    setup() {
      const docsTheme = computed(() => ({ ...theme, primaryColor: primaryColor.value }))
      const route = useRoute()

      const standalone = computed(() => route.matched.some((record) => record.meta.standalone))

      return () =>
        standalone.value
          ? h(RouterView)
          : h(DirectionProvider, { initialDirection: 'ltr' }, () =>
              h(MantineProvider, { theme: docsTheme.value, defaultColorScheme: 'auto' }, () =>
                h(ContextMenuProvider, null, () =>
                  h(CodeHighlightAdapterProvider, { adapter: docsShikiAdapter }, () => h(App)),
                ),
              ),
            )
    },
  })

  app.use(router)
  return app
}
