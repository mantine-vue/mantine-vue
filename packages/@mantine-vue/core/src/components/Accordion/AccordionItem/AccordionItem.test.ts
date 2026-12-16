import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { Accordion } from '../Accordion'
import { AccordionItem } from './AccordionItem'

const defaultProps = { value: 'test' }

const ContextContainer = createContextContainer(AccordionItem, Accordion, {})

describe('@mantine-vue/core/AccordionItem', () => {
  tests.itSupportsSystemProps({
    component: ContextContainer,
    props: defaultProps,
    children: true,
    displayName: 'AccordionItem',
    stylesApiSelectors: ['item'],
    stylesApiName: 'Accordion',
    selector: '.mantine-Accordion-item',
    providerStylesApi: false,
    compound: true,
  })

  tests.itThrowsContextError({
    component: AccordionItem,
    props: defaultProps,
    error: 'Accordion component was not found in the tree',
  })
})
