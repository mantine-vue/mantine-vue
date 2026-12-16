import { withStaticApi } from '../../core'
import ComboboxComponent from './Combobox.vue'
import ComboboxChevronComponent from './ComboboxChevron.vue'
import ComboboxClearButtonComponent from './ComboboxClearButton.vue'
import ComboboxDropdownComponent from './ComboboxDropdown.vue'
import ComboboxDropdownTargetComponent from './ComboboxDropdownTarget.vue'
import ComboboxGroupComponent from './ComboboxGroup.vue'
import ComboboxHiddenInputComponent from './ComboboxHiddenInput.vue'
import ComboboxOptionComponent from './ComboboxOption.vue'
import ComboboxOptionsComponent from './ComboboxOptions.vue'
import ComboboxSearchComponent from './ComboboxSearch.vue'
import { createComboboxSection } from './create-combobox-section'
import { createComboboxTarget } from './create-combobox-target'
import { chevronVarsResolver, varsResolver } from './combobox-utils'
import classes from './Combobox.module.css'

/** Anchors the dropdown *and* receives the combobox events. */
/** Anchors the dropdown *and* receives the combobox events. */
export const ComboboxTarget = withStaticApi(createComboboxTarget('ComboboxTarget', true), {})

/** Receives the combobox events without anchoring the dropdown. */
export const ComboboxEventsTarget = withStaticApi(
  createComboboxTarget('ComboboxEventsTarget', false),
  {},
)

export const ComboboxDropdownTarget = withStaticApi(ComboboxDropdownTargetComponent, {})
export const ComboboxDropdown = withStaticApi(ComboboxDropdownComponent, { classes })
export const ComboboxOptions = withStaticApi(ComboboxOptionsComponent, { classes })
export const ComboboxOption = withStaticApi(ComboboxOptionComponent, { classes })
export const ComboboxSearch = withStaticApi(ComboboxSearchComponent, { classes })
export const ComboboxGroup = withStaticApi(ComboboxGroupComponent, { classes })
export const ComboboxChevron = withStaticApi(ComboboxChevronComponent, {
  classes,
  varsResolver: chevronVarsResolver,
})
export const ComboboxClearButton = withStaticApi(ComboboxClearButtonComponent, {})
export const ComboboxHiddenInput = withStaticApi(ComboboxHiddenInputComponent, {})

export const ComboboxEmpty = withStaticApi(createComboboxSection('ComboboxEmpty', 'empty'), {
  classes,
})
export const ComboboxHeader = withStaticApi(createComboboxSection('ComboboxHeader', 'header'), {
  classes,
})
export const ComboboxFooter = withStaticApi(createComboboxSection('ComboboxFooter', 'footer'), {
  classes,
})

export const Combobox = withStaticApi(ComboboxComponent, {
  classes,
  varsResolver,
  Target: ComboboxTarget,
  EventsTarget: ComboboxEventsTarget,
  DropdownTarget: ComboboxDropdownTarget,
  Dropdown: ComboboxDropdown,
  Options: ComboboxOptions,
  Option: ComboboxOption,
  Search: ComboboxSearch,
  Empty: ComboboxEmpty,
  Header: ComboboxHeader,
  Footer: ComboboxFooter,
  Group: ComboboxGroup,
  Chevron: ComboboxChevron,
  ClearButton: ComboboxClearButton,
  HiddenInput: ComboboxHiddenInput,
})

export type {
  ComboboxChevronProps,
  ComboboxClearButtonProps,
  ComboboxDropdownProps,
  ComboboxDropdownTargetProps,
  ComboboxEmptyProps,
  ComboboxEventsTargetProps,
  ComboboxFooterProps,
  ComboboxGroupProps,
  ComboboxHeaderProps,
  ComboboxHiddenInputProps,
  ComboboxOptionProps,
  ComboboxOptionsProps,
  ComboboxProps,
  ComboboxSearchProps,
  ComboboxSlots,
  ComboboxStylesNames,
  ComboboxTargetProps,
} from './Combobox.types'
