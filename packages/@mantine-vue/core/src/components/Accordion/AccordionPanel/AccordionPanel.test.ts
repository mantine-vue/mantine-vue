import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Accordion } from '../Accordion'
import { AccordionItem } from '../AccordionItem/AccordionItem'
import { AccordionPanel } from './AccordionPanel'

const defaultProps = {}

const _ContextContainer = createContextContainer(AccordionPanel, AccordionItem, { value: 'test' })
const ContextContainer = createContextContainer(_ContextContainer, Accordion, {})

describe('@mantine-vue/core/AccordionPanel', () => {
  tests.itSupportsSystemProps({
    component: ContextContainer,
    props: defaultProps,
    children: true,
    displayName: 'AccordionPanel',
    stylesApiSelectors: ['panel', 'content'],
    stylesApiName: 'Accordion',
    selector: '.mantine-Accordion-panel',
    providerStylesApi: false,
    compound: true,
  })

  tests.itThrowsContextError(
    {
      component: AccordionPanel,
      props: defaultProps,
      error: 'Accordion.Item component was not found in the tree',
    },
    'throws error when rendered outside of Accordion.Item context',
  )

  tests.itThrowsContextError(
    {
      component: _ContextContainer,
      props: defaultProps,
      error: 'Accordion component was not found in the tree',
    },
    'throws error when rendered outside of Accordion context',
  )
})
