import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Accordion } from '../Accordion'
import { AccordionItem } from '../AccordionItem/AccordionItem'
import { AccordionControl } from './AccordionControl'

const defaultProps = { icon: '$' }

const _ContextContainer = createContextContainer(AccordionControl, AccordionItem, { value: 'test' })
const ContextContainer = createContextContainer(_ContextContainer, Accordion, {})

describe('@mantine-vue/core/AccordionControl', () => {
  tests.itSupportsSystemProps({
    component: ContextContainer,
    props: defaultProps,
    children: true,
    displayName: 'AccordionControl',
    stylesApiSelectors: ['control', 'chevron', 'label', 'icon'],
    stylesApiName: 'Accordion',
    selector: '.mantine-Accordion-control',
    providerStylesApi: false,
    compound: true,
  })

  tests.itThrowsContextError(
    {
      component: AccordionControl,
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
