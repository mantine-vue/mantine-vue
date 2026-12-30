/**
 * Shared test harness for Mantine Vue components. Imported in tests as
 * `@mantine-vue-tests/core`; never part of the published package.
 */
import {
  itConnectsLabelAndInput,
  itHandlesSwitchCheckboxState,
  itSupportsInputAsterisk,
  itSupportsInputContainer,
  itSupportsInputProps,
  itSupportsInputSections,
  itSupportsInputWrapperElements,
  itSupportsInputWrapperOrder,
  itSupportsInputWrapperProps,
  itSupportsSharedInputDefaults,
} from './inputs'
import { itFollowsParentChildren } from './it-follows-parent-children'
import { itSupportsConditionalSlots } from './it-supports-conditional-slots'
import { itSupportsSystemProps } from './it-supports-system-props'
import { itSupportsVModel } from './it-supports-v-model'
import {
  itHasClasses,
  itHasExtend,
  itHasStaticVarsResolver,
  itHasWithProps,
  itIsPolymorphic,
  itRendersChildren,
  itSupportsClassName,
  itSupportsFocusEvents,
  itSupportsHiddenVisible,
  itSupportsId,
  itSupportsLightDarkHidden,
  itSupportsMod,
  itSupportsOthers,
  itSupportsProviderDefaultProps,
  itSupportsRef,
  itSupportsSize,
  itSupportsStyle,
  itSupportsStylesApi,
  itSupportsVariant,
  itThrowsContextError,
} from './shared'
import {
  itSupportsBackgroundProps,
  itSupportsColorsProps,
  itSupportsFontsProps,
  itSupportsMarginsProps,
  itSupportsPaddingsProps,
  itSupportsPositionProps,
  itSupportsSizeProps,
} from './style-props'

export const tests = {
  itFollowsParentChildren,
  itSupportsConditionalSlots,
  itSupportsVModel,
  itIsPolymorphic,
  itRendersChildren,
  itSupportsClassName,
  itSupportsOthers,
  itSupportsRef,
  itSupportsStyle,
  itSupportsFocusEvents,
  itSupportsProviderDefaultProps,
  itSupportsStylesApi,
  itThrowsContextError,
  itSupportsVariant,
  itSupportsSize,
  itHasExtend,
  itHasClasses,
  itHasStaticVarsResolver,
  itHasWithProps,
  itSupportsHiddenVisible,
  itSupportsLightDarkHidden,
  itSupportsId,
  itSupportsMod,

  itSupportsMarginsProps,
  itSupportsPaddingsProps,
  itSupportsColorsProps,
  itSupportsFontsProps,
  itSupportsSizeProps,
  itSupportsBackgroundProps,
  itSupportsPositionProps,

  itSupportsInputSections,
  itSupportsInputContainer,
  itSupportsInputAsterisk,
  itSupportsInputWrapperOrder,
  itSupportsInputWrapperElements,
  itHandlesSwitchCheckboxState,
  itConnectsLabelAndInput,

  itSupportsSystemProps,
  itSupportsInputWrapperProps,
  itSupportsInputProps,
  itSupportsSharedInputDefaults,
}

export { createContextContainer } from './create-context-container'
export {
  expectStyle,
  fireEvent,
  getAllByRole,
  getByLabelText,
  getByPlaceholderText,
  getByRole,
  getByText,
  queryAllByLabelText,
  queryAllByRole,
  queryAllByText,
  queryByText,
  userEvent,
  waitFor,
} from './dom'
export {
  externalInputFill,
  inputDefaultProps,
  inputStylesApiSelectors,
  inputWrapperQueries,
} from './inputs'
export { flush, render, renderAsync, wait } from './render'
export type { Renderable, RenderResult } from './render'
export { renderToHtml } from './render-to-html'
export { renderComponent } from './shared'
