import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByText, render, tests } from '@mantine-vue-tests/core'
import { Stepper } from '../Stepper'
import { StepperStep } from './StepperStep'

const TestContainer = createContextContainer(StepperStep, Stepper, { active: 0 })

const defaultProps = {
  label: 'test-label',
  description: 'test-description',
  step: 1,
}

describe('@mantine-vue/core/StepperStep', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'StepperStep',
    stylesApiSelectors: [
      'step',
      'stepBody',
      'stepDescription',
      'stepIcon',
      'stepIconContent',
      'stepLabel',
      'stepWrapper',
    ],
    compound: true,
    providerStylesApi: false,
    stylesApiName: 'Stepper',
    selector: '.mantine-Stepper-step',
  })

  it('renders icon when withIcon is true', async () => {
    const { rerender, container } = render(() => h(TestContainer, { withIcon: false }))
    expect(container.querySelectorAll('.mantine-Stepper-stepIcon')).toHaveLength(0)

    await rerender(() => h(TestContainer, { withIcon: true }))
    expect(container.querySelectorAll('.mantine-Stepper-stepIcon')).toHaveLength(1)
  })

  it('renders step body if Step has label or description', async () => {
    const { rerender, container } = render(() => h(TestContainer))
    expect(container.querySelectorAll('.mantine-Stepper-stepBody')).toHaveLength(0)

    await rerender(() => h(TestContainer, { label: 'test-label' }))
    expect(getByText('test-label')).toBeTruthy()

    await rerender(() => h(TestContainer, { description: 'test-description' }))
    expect(getByText('test-description')).toBeTruthy()
  })
})
