import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { getAllByRole, getByText, render, tests, userEvent } from '@mantine-vue-tests/core'
import { render as renderInProvider } from '@mantine-vue-tests/core'
import { Stepper } from './Stepper'
import { StepperCompleted } from './StepperCompleted/StepperCompleted'
import { StepperStep } from './StepperStep/StepperStep'

const steps = () => [
  ...[0, 1, 2, 3].map((index) =>
    h(
      Stepper.Step,
      { label: String(index), key: index, description: String(index) },
      () => `test-step-content-${index}`,
    ),
  ),
  h(Stepper.Completed, { key: 4 }, () => 'test-step-completed'),
]

const defaultProps = { active: 1 }

const renderStepper = (props: Record<string, any> = {}) =>
  render(() => h(Stepper, { ...defaultProps, ...props }, steps))

describe('@mantine-vue/core/Stepper', () => {
  tests.itSupportsSystemProps({
    component: Stepper,
    props: defaultProps,
    slots: { default: steps },
    varsResolver: true,
    displayName: 'Stepper',
    stylesApiSelectors: [
      'root',
      'content',
      'separator',
      'step',
      'stepBody',
      'stepCompletedIcon',
      'stepDescription',
      'stepIcon',
      'stepIconContent',
      'stepLabel',
      'stepWrapper',
      'steps',
    ],
  })

  it('calls onStepClick with clicked step index', async () => {
    const spy = vi.fn()
    renderStepper({ onStepClick: spy })
    await userEvent.click(getAllByRole('button')[2])
    expect(spy).toHaveBeenCalledWith(2)
  })

  it('renders content of active step', async () => {
    const { rerender } = renderStepper({ active: 1 })
    expect(getByText('test-step-content-1')).toBeTruthy()
    await rerender(() => h(Stepper, { active: 3 }, steps))
    expect(getByText('test-step-content-3')).toBeTruthy()
    await rerender(() => h(Stepper, { active: 4 }, steps))
    expect(getByText('test-step-completed')).toBeTruthy()
    await rerender(() => h(Stepper, { active: 100 }, steps))
    expect(getByText('test-step-completed')).toBeTruthy()
  })

  it('exposes Stepper.Step and Stepper.Completed components', () => {
    expect(Stepper.Step).toBe(StepperStep)
    expect(Stepper.Completed).toBe(StepperCompleted)
  })

  it('allows bidirectional selection between steps by default', async () => {
    const spy = vi.fn()
    renderStepper({ onStepClick: spy })

    await userEvent.click(getAllByRole('button')[3])
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(3)

    await userEvent.click(getAllByRole('button')[0])
    expect(spy).toHaveBeenCalledTimes(2)
    expect(spy).toHaveBeenCalledWith(0)
  })

  it('only allows selecting previous steps if the allowNextStepsSelect prop is set to false and no truthy allowStepSelectprop is present on any steps', async () => {
    const spy = vi.fn()
    renderStepper({ onStepClick: spy, allowNextStepsSelect: false })

    await userEvent.click(getAllByRole('button')[2])
    expect(spy).not.toHaveBeenCalled()

    await userEvent.click(getAllByRole('button')[0])
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(0)
  })

  it('allows any steps to be selected if a Step has the allowStepSelect prop set to true even if a falsy allowNextStepsSelect prop is present on the Stepper', async () => {
    const spy = vi.fn()
    render(() =>
      h(Stepper, { onStepClick: spy, allowNextStepsSelect: false, active: 0 }, () => [
        h(Stepper.Step, { label: '0', key: 0, description: '0' }, () => 'test-step-content-0'),
        h(Stepper.Step, { label: '1', key: 1, description: '1' }, () => 'test-step-content-1'),
        h(
          Stepper.Step,
          { label: '2', key: 2, description: '2', allowStepSelect: true },
          () => 'test-step-content-2',
        ),
      ]),
    )

    await userEvent.click(getAllByRole('button')[1])
    expect(spy).not.toHaveBeenCalled()

    await userEvent.click(getAllByRole('button')[2])
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(2)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(...args: any[]): any {
      if (args.length === 1) return renderInProvider(args[0]).wrapper
      const [component, props = {}, slots] = args
      return renderInProvider(() => h(component, props, slots)).wrapper
    }

    it('exposes compound components and renders active content', () => {
      const wrapper = withProvider(() =>
        h(Stepper, { active: 1 }, () => [
          h(
            StepperStep,
            { label: 'First', description: 'First description' },
            () => 'First content',
          ),
          h(StepperStep, { label: 'Second' }, () => 'Second content'),
          h(StepperCompleted, null, () => 'Completed content'),
        ]),
      )

      expect(Stepper.Step).toBe(StepperStep)
      expect(Stepper.Completed).toBe(StepperCompleted)
      expect(wrapper.findAll('.mantine-Stepper-step')).toHaveLength(2)
      expect(wrapper.findAll('.mantine-Stepper-separator')).toHaveLength(1)
      expect(wrapper.findAll('.mantine-Stepper-step[data-completed]')).toHaveLength(1)
      expect(wrapper.findAll('.mantine-Stepper-step[data-progress]')).toHaveLength(1)
      expect(wrapper.text()).toContain('Second content')
      expect(wrapper.text()).not.toContain('First content')
    })
    it('supports completed content and keepMounted', () => {
      const wrapper = withProvider(() =>
        h(Stepper, { active: 2, keepMounted: true }, () => [
          h(StepperStep, { label: 'First' }, () => 'First content'),
          h(StepperStep, { label: 'Second' }, () => 'Second content'),
          h(StepperCompleted, null, () => 'Completed content'),
        ]),
      )

      const content = wrapper.findAll('.mantine-Stepper-content')
      expect(content).toHaveLength(3)
      expect(content[0].attributes('style')).toContain('display: none')
      expect(content[2].text()).toBe('Completed content')
      expect(content[2].attributes('style') ?? '').not.toContain('display: none')
    })
    it('enforces selection rules and step overrides', async () => {
      const onStepClick = vi.fn()
      const wrapper = withProvider(() =>
        h(Stepper, { active: 1, allowNextStepsSelect: false, onStepClick }, () => [
          h(StepperStep, { label: 'Previous' }),
          h(StepperStep, { label: 'Current' }),
          h(StepperStep, { label: 'Next' }),
          h(StepperStep, { label: 'Override', allowStepSelect: true }),
        ]),
      )
      const steps = wrapper.findAll('.mantine-Stepper-step')

      await steps[0].trigger('click')
      await steps[1].trigger('click')
      await steps[2].trigger('click')
      await steps[3].trigger('click')

      expect(onStepClick.mock.calls).toEqual([[0], [3]])
      expect(steps[2].attributes('tabindex')).toBe('-1')
      expect(steps[3].attributes('data-allow-click')).toBeDefined()
    })
    it('supports vertical orientation, custom fragments, and variables', () => {
      const wrapper = withProvider(() =>
        h(
          Stepper,
          { active: 0, orientation: 'vertical', iconPosition: 'right', size: 'sm', iconSize: 30 },
          () => [
            h(StepperStep, {
              label: ({ step }: any) => `Step ${step}`,
              icon: ({ step }: any) => `I${step}`,
            }),
          ],
        ),
      )

      expect(wrapper.find('.mantine-Stepper-steps').attributes('data-orientation')).toBe('vertical')
      expect(wrapper.find('.mantine-Stepper-step').classes()).toContain(
        (Stepper.classes as Record<string, string>)['step--vertical'],
      )
      expect(wrapper.text()).toContain('Step 0')
      expect(wrapper.text()).toContain('I0')
      expect(wrapper.find('.mantine-Stepper-root').attributes('style')).toContain(
        '--stepper-icon-size: calc(1.875rem * var(--mantine-scale))',
      )
    })
    it('supports labels positioned below step icons', () => {
      const wrapper = withProvider(() =>
        h(Stepper, { active: 0, labelPosition: 'bottom' }, () => [
          h(StepperStep, { label: 'First', description: 'Description' }),
          h(StepperStep, { label: 'Second' }),
        ]),
      )

      expect(wrapper.find('.mantine-Stepper-steps').attributes('data-label-position')).toBe(
        'bottom',
      )
      expect(wrapper.findAll('.mantine-Stepper-step')[0].attributes('data-label-position')).toBe(
        'bottom',
      )
    })
    it('Stepper.Step: step level #icon slot is not shadowed by the injected step number', () => {
      const wrapper = withProvider(
        Stepper,
        { active: 0 },
        {
          default: () => [
            h(
              StepperStep,
              { label: 'Step 1' },
              { icon: () => h('span', { class: 'slot-icon' }, 'A') },
            ),
            h(StepperStep, { label: 'Step 2' }),
          ],
        },
      )

      expect(wrapper.find('.slot-icon').exists()).toBe(true)
      // The step without its own icon still falls back to the step number
      expect(wrapper.text()).toContain('2')
    })
    it('Stepper.Step: step icon prop wins over the step #icon slot', () => {
      const wrapper = withProvider(
        Stepper,
        { active: 0 },
        {
          default: () => [
            h(
              StepperStep,
              { label: 'Step 1', icon: h('span', { class: 'prop-icon' }) },
              { icon: () => h('span', { class: 'slot-icon' }) },
            ),
          ],
        },
      )

      expect(wrapper.find('.prop-icon').exists()).toBe(true)
      expect(wrapper.find('.slot-icon').exists()).toBe(false)
    })
    it('Stepper: root #icon slot is the fallback for steps without their own icon slot', () => {
      const wrapper = withProvider(
        Stepper,
        { active: 0 },
        {
          default: () => [
            h(StepperStep, { label: 'Step 1' }, { icon: () => h('span', { class: 'own-icon' }) }),
            h(StepperStep, { label: 'Step 2' }),
          ],
          icon: () => h('span', { class: 'inherited-icon' }),
        },
      )

      expect(wrapper.findAll('.own-icon')).toHaveLength(1)
      expect(wrapper.findAll('.inherited-icon')).toHaveLength(1)
    })
  })
})
