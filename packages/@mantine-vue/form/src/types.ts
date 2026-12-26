import type { ComputedRef, Ref, VNodeChild } from 'vue'
import type { formRootRule } from './validators'

export type FormErrors = Record<string, any>
export type FormStatus = Record<string, boolean>
/** Error returned by the built-in validators, their results are never wrapped in a promise */
export type FormSyncError = VNodeChild
export interface FormValidationResult {
  hasErrors: boolean
  errors: FormErrors
}
export interface FormFieldValidationResult {
  hasError: boolean
  error: any
}
export type FormMode = 'controlled' | 'uncontrolled'
export type OnSubmitPreventDefault = 'always' | 'never' | 'validation-failed'
export interface ReorderPayload {
  from: number
  to: number
}
/** Can return a promise, `signal` is aborted when a newer validation supersedes the current one */
export type FormRule<Value, Values> = (
  value: Value,
  values: Values,
  path: string,
  signal?: AbortSignal,
) => any
/** Rules of values that are typed as `any`, a named type stops infinite recursion */
export interface FormUntypedRules<InitValues> {
  [key: string]: FormRule<any, InitValues> | FormUntypedRules<InitValues> | undefined
  [formRootRule]?: FormRule<any, InitValues>
}
export type FormRulesRecord<Values, InitValues = Values> = {
  [K in keyof Values]?: 0 extends 1 & Values[K]
    ? FormRule<any, InitValues> | FormUntypedRules<InitValues>
    : NonNullable<Values[K]> extends ReadonlyArray<infer ListValue>
      ?
          | (Partial<{
              [ListKey in keyof ListValue]: ListValue[ListKey] extends ReadonlyArray<
                infer NestedItem
              >
                ?
                    | (Partial<{
                        [NestedKey in keyof NestedItem]: FormRule<NestedItem[NestedKey], InitValues>
                      }> & { [formRootRule]?: FormRule<ListValue[ListKey], InitValues> })
                    | FormRule<ListValue[ListKey], InitValues>
                :
                    | FormRulesRecord<ListValue[ListKey], InitValues>
                    | FormRule<ListValue[ListKey], InitValues>
            }> & { [formRootRule]?: FormRule<Values[K], InitValues> })
          | FormRule<Values[K], InitValues>
      : NonNullable<Values[K]> extends Record<string, any>
        ? FormRulesRecord<NonNullable<Values[K]>, InitValues> | FormRule<Values[K], InitValues>
        : FormRule<Values[K], InitValues>
} & { [formRootRule]?: FormRule<Values, InitValues> }
export type FormValidateInput<Values> =
  | FormRulesRecord<Values>
  | ((values: Values) => FormErrors | Promise<FormErrors>)

type IsAny<Value> = 0 extends 1 & Value ? true : false

/** Rules that return `any` are considered to be sync */
type IsAsyncFn<Fn> = Fn extends (...args: any[]) => infer Result
  ? IsAny<Result> extends true
    ? false
    : [Extract<Result, Promise<any>>] extends [never]
      ? false
      : true
  : false

type HasAsyncInRecord<Rules, Depth extends unknown[]> = true extends {
  [K in keyof Rules]: IsAny<Rules[K]> extends true ? false : HasAsyncRules<Rules[K], Depth>
}[keyof Rules]
  ? true
  : false

/** `boolean` if it is not known whether the rules are async, rules are checked up to 8 levels deep */
export type HasAsyncRules<Rules, Depth extends unknown[] = []> =
  IsAny<Rules> extends true
    ? boolean
    : Rules extends (...args: any[]) => any
      ? IsAsyncFn<Rules>
      : Depth['length'] extends 8
        ? false
        : Rules extends object
          ? HasAsyncInRecord<Rules, [...Depth, unknown]>
          : false

/** Promise if validation is async, plain result if it is sync, both if it is not known */
export type FormValidationOutput<Result, Async extends boolean = boolean> = [Async] extends [true]
  ? Promise<Result>
  : [Async] extends [false]
    ? Result
    : Result | Promise<Result>

export interface UseFormInput<Values extends Record<string, any>, TransformedValues = Values> {
  name?: string
  mode?: FormMode
  initialValues?: Values
  initialErrors?: FormErrors
  initialDirty?: FormStatus
  initialTouched?: FormStatus
  clearInputErrorOnChange?: boolean
  validateInputOnChange?: boolean | string[]
  validateInputOnBlur?: boolean | string[]
  validate?: FormValidateInput<Values>
  transformValues?: (values: Values) => TransformedValues
  onValuesChange?: (values: Values, previous: Values) => void
  enhanceGetInputProps?: (payload: {
    inputProps: Record<string, any>
    field: keyof Values | string
    options: GetInputPropsOptions
    form: UseFormReturnType<Values, TransformedValues>
  }) => Record<string, any> | undefined | void
  onSubmitPreventDefault?: OnSubmitPreventDefault
  touchTrigger?: 'focus' | 'change'
  cascadeUpdates?: boolean
  /** Delay in ms of validation triggered by `validateInputOnChange` and `validateInputOnBlur`, `0` by default */
  validateDebounce?: number
  /** Converts an error thrown by a rule to the field error, returns error message by default */
  resolveValidationError?: (error: unknown) => any
}

export interface GetInputPropsOptions {
  type?: 'input' | 'checkbox' | 'radio'
  withError?: boolean
  withFocus?: boolean
  value?: any
}

export interface UseFormReturnType<
  Values extends Record<string, any>,
  TransformedValues = Values,
  Async extends boolean = boolean,
> {
  values: Ref<Values>
  initialized: Ref<boolean>
  errors: Ref<FormErrors>
  touched: Ref<FormStatus>
  dirty: Ref<FormStatus>
  submitting: Ref<boolean>
  /** `true` while any async validation is in progress */
  validating: ComputedRef<boolean>
  /** Returns `true` while async validation of the field, or of any field without `path`, is in progress */
  isValidating: (path?: keyof Values | string) => boolean
  watch: (
    path: keyof Values | string,
    subscriber: (input: {
      previousValue: any
      value: any
      touched: boolean
      dirty: boolean
    }) => void,
  ) => () => void
  /** Returns a readonly computed ref that updates when the value at `path` changes. */
  useWatchValue: <Path extends keyof Values | string>(path: Path) => ComputedRef<any>
  getValues: () => Values
  getInitialValues: () => Values
  setInitialValues: (values: Values) => void
  setValues: (values: Partial<Values> | ((values: Values) => Partial<Values>)) => void
  setFieldValue: (
    path: keyof Values | string,
    value: any,
    options?: { forceUpdate?: boolean },
  ) => void
  reset: () => void
  onReset: (event?: Event) => void
  resetField: (path: keyof Values | string) => void
  initialize: (values: Values) => void
  setSubmitting: (submitting: boolean | ((submitting: boolean) => boolean)) => void
  setErrors: (errors: FormErrors | ((errors: FormErrors) => FormErrors)) => void
  setFieldError: (path: keyof Values | string, error: any) => void
  clearFieldError: (path: keyof Values | string) => void
  clearErrors: () => void
  setTouched: (touched: FormStatus | ((touched: FormStatus) => FormStatus)) => void
  setDirty: (dirty: FormStatus | ((dirty: FormStatus) => FormStatus)) => void
  resetTouched: () => void
  resetDirty: (values?: Values) => void
  getTouched: () => FormStatus
  getDirty: () => FormStatus
  isTouched: (path?: keyof Values | string) => boolean
  isDirty: (path?: keyof Values | string) => boolean
  reorderListItem: (path: keyof Values | string, payload: ReorderPayload) => void
  insertListItem: (path: keyof Values | string, item: any, index?: number) => void
  removeListItem: (path: keyof Values | string, index: number) => void
  replaceListItem: (path: keyof Values | string, index: number, item: any) => void
  /** Returns a promise if any of the rules is async */
  validate: () => FormValidationOutput<FormValidationResult, Async>
  /** Returns a promise if any of the rules is async */
  validateField: (
    path: keyof Values | string,
  ) => FormValidationOutput<FormFieldValidationResult, Async>
  /** Returns a promise if any of the rules is async */
  isValid: (path?: keyof Values | string) => FormValidationOutput<boolean, Async>
  getInputProps: (
    path: keyof Values | string,
    options?: GetInputPropsOptions,
  ) => Record<string, any>
  onSubmit: (
    submit: (values: TransformedValues, event?: Event) => void | Promise<void>,
    validationFailure?: (errors: FormErrors, values: Values, event?: Event) => void,
  ) => (event?: Event) => void
  getTransformedValues: (values?: Values) => TransformedValues
  key: (path: keyof Values | string) => string
  getInputNode: <NodeType extends HTMLElement = HTMLElement>(
    path: keyof Values | string,
  ) => NodeType | null
}
