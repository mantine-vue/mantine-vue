import { defineComponent, h } from 'vue'
import {
  ActionIcon,
  Group,
  MantineThemeProvider,
  createTheme,
  darken,
  defaultVariantColorsResolver,
  parseThemeColor,
  rgba,
} from '@mantine-vue/core'
import { PhFingerprint, PhImage } from '@phosphor-icons/vue'
import type { MantineDemo } from '@/demo'
import type { VariantColorsResolver } from '@mantine-vue/core'

const code = `
<script setup lang="ts">
import {
  ActionIcon,
  Group,
  MantineProvider,
  createTheme,
  darken,
  defaultVariantColorsResolver,
  parseThemeColor,
  rgba,
} from '@mantine-vue/core'
import type { VariantColorsResolver } from '@mantine-vue/core'
import { PhFingerprint, PhImage } from '@phosphor-icons/vue'

const variantColorResolver: VariantColorsResolver = (input) => {
  const defaultResolvedColors = defaultVariantColorsResolver(input)
  const parsedColor = parseThemeColor({
    color: input.color || input.theme.primaryColor,
    theme: input.theme,
  })

  // Override some properties for variant
  if (parsedColor.isThemeColor && parsedColor.color === 'lime' && input.variant === 'filled') {
    return {
      ...defaultResolvedColors,
      color: 'var(--mantine-color-black)',
      hoverColor: 'var(--mantine-color-black)',
    }
  }

  // Completely override variant
  if (input.variant === 'light') {
    return {
      background: rgba(parsedColor.value, 0.1),
      hover: rgba(parsedColor.value, 0.15),
      border: \`1px solid \${parsedColor.value}\`,
      color: darken(parsedColor.value, 0.1),
    }
  }

  return defaultResolvedColors
}

const theme = createTheme({ variantColorResolver })
</script>

<template>
  <MantineProvider :theme="theme">
    <Group>
      <ActionIcon color="lime.4" variant="filled" size="lg" aria-label="Photo">
        <PhImage :size="20" />
      </ActionIcon>
      <ActionIcon color="orange" variant="light" size="lg" aria-label="Fingerprint">
        <PhFingerprint :size="20" />
      </ActionIcon>
    </Group>
  </MantineProvider>
</template>
`

const variantColorResolver: VariantColorsResolver = (input) => {
  const defaultResolvedColors = defaultVariantColorsResolver(input)
  const parsedColor = parseThemeColor({
    color: input.color || input.theme.primaryColor,
    theme: input.theme,
  })

  // Override some properties for variant
  if (parsedColor.isThemeColor && parsedColor.color === 'lime' && input.variant === 'filled') {
    return {
      ...defaultResolvedColors,
      color: 'var(--mantine-color-black)',
      hoverColor: 'var(--mantine-color-black)',
    }
  }

  // Completely override variant
  if (input.variant === 'light') {
    return {
      background: rgba(parsedColor.value, 0.1),
      hover: rgba(parsedColor.value, 0.15),
      border: `1px solid ${parsedColor.value}`,
      color: darken(parsedColor.value, 0.1),
    }
  }

  return defaultResolvedColors
}

const theme = createTheme({ variantColorResolver })

const Demo = defineComponent({
  name: 'ActionIconVariantColorsResolverDemo',
  setup: () => () =>
    h(
      MantineThemeProvider,
      { theme },
      {
        default: () =>
          h(Group, null, {
            default: () => [
              h(
                ActionIcon,
                { color: 'lime.4', variant: 'filled', size: 'lg', 'aria-label': 'Photo' },
                { default: () => h(PhImage, { size: 20 }) },
              ),
              h(
                ActionIcon,
                { color: 'orange', variant: 'light', size: 'lg', 'aria-label': 'Fingerprint' },
                { default: () => h(PhFingerprint, { size: 20 }) },
              ),
            ],
          }),
      },
    ),
})

export const variantColorsResolver: MantineDemo = {
  type: 'code',
  component: Demo,
  centered: true,
  defaultExpanded: false,
  code,
}
