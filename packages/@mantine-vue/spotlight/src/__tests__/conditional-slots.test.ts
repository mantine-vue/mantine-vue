import { describe } from 'vitest'
import { h } from 'vue'
import { tests } from '@mantine-vue-tests/core'
import { createSpotlightStore, Spotlight, SpotlightAction } from '../index'

describe('@mantine-vue/spotlight conditional slots', () => {
  tests.itSupportsConditionalSlots(
    {
      component: SpotlightAction,
      props: { label: 'Home' },
      slots: ['leftSection', 'rightSection'],
      wrap: (node) =>
        h(
          Spotlight.Root,
          {
            store: createSpotlightStore(),
            forceOpened: true,
            query: '',
            withinPortal: false,
          } as any,
          () => h(Spotlight.ActionsList, null, node),
        ),
    },
    'SpotlightAction',
  )
})
