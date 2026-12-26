import { getPath } from './paths'
import type {
  FormErrors,
  FormFieldValidationResult,
  FormRule,
  FormRulesRecord,
  FormSyncError,
  FormValidateInput,
  FormValidationResult,
} from './types'

function filterErrors(errors: FormErrors): FormErrors {
  if (errors === null || typeof errors !== 'object') {
    return {}
  }

  return Object.keys(errors).reduce<FormErrors>((acc, key) => {
    const errorValue = errors[key]

    if (errorValue !== undefined && errorValue !== null && errorValue !== false) {
      acc[key] = errorValue
    }

    return acc
  }, {})
}

export function hasLength(payload: { min?: number; max?: number }, error: any = true) {
  return (value: string | unknown[]): FormSyncError => {
    if (payload.min !== undefined && value.length < payload.min) {
      return error
    }

    if (payload.max !== undefined && value.length > payload.max) {
      return error
    }

    return null
  }
}

export function isNotEmpty(error: any = true) {
  return (value: unknown): FormSyncError => {
    if (Array.isArray(value)) {
      return value.length > 0 ? null : error
    }

    return value !== null && value !== undefined && String(value).trim().length > 0 ? null : error
  }
}

export function matches(regexp: RegExp, error: any = true) {
  // A copy keeps `g` and `y` regexps from carrying `lastIndex` between validations.
  const expression = new RegExp(regexp.source, regexp.flags)

  return (value: string): FormSyncError => {
    expression.lastIndex = 0
    return expression.test(value) ? null : error
  }
}

export function isEmail(error: any = true) {
  return matches(/^\S+@\S+$/i, error)
}

export function isInRange(payload: { min?: number; max?: number }, error: any = true) {
  return (value: number): FormSyncError => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return error
    }

    if (payload.min !== undefined && value < payload.min) {
      return error
    }

    if (payload.max !== undefined && value > payload.max) {
      return error
    }

    return null
  }
}

export function matchesField(path: string, error: any = true) {
  return (value: unknown, values: Record<string, any>): FormSyncError =>
    value === getPath(path, values) ? null : error
}

function getHtmlText(input: string) {
  return input
    .replace(/&(?:nbsp|NonBreakingSpace|#0*160|#[xX]0*[aA]0);/g, ' ')
    .replace(/<\/?[^>]+(>|$)/g, '')
}

export function isNotEmptyHtml(error: any = true) {
  return (value: string): FormSyncError =>
    typeof value === 'string' && getHtmlText(value).trim().length > 0 ? null : error
}

export function isJsonString(error: any = true) {
  return (value: string): FormSyncError => {
    try {
      JSON.parse(value)
      return null
    } catch {
      return error
    }
  }
}

export const formRootRule = Symbol('root-rule')

type ResolveValidationError = (error: unknown) => any

export const defaultResolveValidationError: ResolveValidationError = (error) =>
  error instanceof Error ? error.message : String(error)

function validateRulesRecord<Values>(
  rules: FormRulesRecord<Values> | undefined,
  values: Values,
  resolveValidationError: ResolveValidationError,
  signal: AbortSignal,
  path = '',
  errors: FormErrors = {},
): FormErrors | Promise<FormErrors> {
  if (typeof rules !== 'object' || rules === null) {
    return errors
  }

  const pending: Promise<unknown>[] = []

  const applyRule = (rule: FormRule<any, Values>, value: unknown, rulePath: string) => {
    const result = rule(value, values, rulePath, signal)

    if (result instanceof Promise) {
      pending.push(
        result.then(
          (error) => {
            errors[rulePath] = error
          },
          (error) => {
            errors[rulePath] = resolveValidationError(error)
          },
        ),
      )
    } else {
      errors[rulePath] = result
    }
  }

  const applyRecord = (record: any, recordPath: string) => {
    const result = validateRulesRecord(
      record,
      values,
      resolveValidationError,
      signal,
      recordPath,
      errors,
    )

    if (result instanceof Promise) {
      pending.push(result)
    }
  }

  // A root rule nested in a record is run once by its parent; only the top level runs its own.
  if (path === '' && formRootRule in rules) {
    applyRule((rules as any)[formRootRule], values, path)
  }

  Object.keys(rules).forEach((ruleKey) => {
    const rule = (rules as any)[ruleKey]
    const rulePath = `${path === '' ? '' : `${path}.`}${ruleKey}`
    const value: any = getPath(rulePath, values as any)

    if (typeof rule === 'function') {
      applyRule(rule, value, rulePath)
    }

    if (typeof rule !== 'object' || rule === null) {
      return
    }

    if (Array.isArray(value)) {
      value.forEach((_item, index) => applyRecord(rule, `${rulePath}.${index}`))
    } else if (typeof value === 'object' && value !== null) {
      applyRecord(rule, rulePath)
    }

    if (typeof value === 'object' && value !== null && formRootRule in rule) {
      applyRule((rule as any)[formRootRule], value, rulePath)
    }
  })

  return pending.length > 0 ? Promise.all(pending).then(() => errors) : errors
}

function getValidationResults(errors: FormErrors): FormValidationResult {
  const filteredErrors = filterErrors(errors)
  return { hasErrors: Object.keys(filteredErrors).length > 0, errors: filteredErrors }
}

export function validateValues<Values extends Record<string, any>>(
  rules: FormValidateInput<Values> | undefined,
  values: Values,
  resolveValidationError: ResolveValidationError = defaultResolveValidationError,
  signal: AbortSignal = new AbortController().signal,
): FormValidationResult | Promise<FormValidationResult> {
  const errors =
    typeof rules === 'function'
      ? rules(values)
      : validateRulesRecord(rules, values, resolveValidationError, signal)

  return errors instanceof Promise
    ? errors.then(getValidationResults)
    : getValidationResults(errors)
}

/** Rule of a single field, so validating it does not run (async) rules of other fields */
function getRuleForPath(path: string, rules: any): FormRule<any, any> | null {
  let current = rules

  for (const segment of path.split('.')) {
    if (/^\d+$/.test(segment)) {
      continue
    }

    if (current === null || typeof current !== 'object') {
      return null
    }

    current = current[segment]
  }

  return typeof current === 'function' ? current : null
}

function getFieldResult(path: string, errors: FormErrors): FormFieldValidationResult {
  const errorPath = Object.keys(errors).find((key) => key === path || key.startsWith(`${path}.`))
  return {
    hasError: errorPath !== undefined,
    error: errorPath !== undefined ? errors[errorPath] : null,
  }
}

export function validateFieldValue<Values extends Record<string, any>>(
  path: PropertyKey,
  rules: FormValidateInput<Values> | undefined,
  values: Values,
  resolveValidationError: ResolveValidationError = defaultResolveValidationError,
  signal: AbortSignal = new AbortController().signal,
): FormFieldValidationResult | Promise<FormFieldValidationResult> {
  const key = String(path)
  const rule = typeof rules === 'function' ? null : getRuleForPath(key, rules)

  if (!rule) {
    const results = validateValues(rules, values, resolveValidationError, signal)
    return results instanceof Promise
      ? results.then(({ errors }) => getFieldResult(key, errors))
      : getFieldResult(key, results.errors)
  }

  const resolve = (error: any): FormFieldValidationResult =>
    getFieldResult(key, filterErrors({ [key]: error }))
  const reject = (error: unknown): FormFieldValidationResult => ({
    hasError: true,
    error: resolveValidationError(error),
  })

  try {
    const result = rule(getPath(key, values), values, key, signal)
    return result instanceof Promise ? result.then(resolve, reject) : resolve(result)
  } catch (error) {
    return reject(error)
  }
}

interface StandardSchemaIssue {
  readonly message: string
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>
}

interface StandardSchemaResult {
  readonly issues?: ReadonlyArray<StandardSchemaIssue>
}

/** Schema that implements https://standardschema.dev, for example, zod, valibot or arktype schema */
export interface FormStandardSchema {
  readonly '~standard': {
    readonly validate: (value: unknown) => StandardSchemaResult | Promise<StandardSchemaResult>
  }
}

export interface SchemaResolverOptions<Sync extends boolean = boolean> {
  /** Set to `true` if the schema is sync, `false` if it has async checks. By default, depends on the schema. */
  sync?: Sync
}

function getStandardSchemaErrors({ issues = [] }: StandardSchemaResult): FormErrors {
  return issues.reduce<FormErrors>((acc, issue) => {
    const path = (issue.path ?? [])
      .map((segment) => String(typeof segment === 'object' ? segment.key : segment))
      .join('.')
    acc[path] ??= issue.message
    return acc
  }, {})
}

export function schemaResolver(
  schema: FormStandardSchema,
  options: SchemaResolverOptions<true> & { sync: true },
): (values: any) => FormErrors
export function schemaResolver(
  schema: FormStandardSchema,
  options: SchemaResolverOptions<false> & { sync: false },
): (values: any) => Promise<FormErrors>
export function schemaResolver<T>(schema: {
  safeParse: (value: T) => any
}): (values: T) => FormErrors
export function schemaResolver(
  schema: FormStandardSchema,
): (values: any) => FormErrors | Promise<FormErrors>
export function schemaResolver(schema: any, { sync }: SchemaResolverOptions = {}) {
  return (values: any): any => {
    if (sync === undefined && typeof schema.safeParse === 'function') {
      const result = schema.safeParse(values)
      if (result.success) {
        return {}
      }

      return result.error.issues.reduce((acc: FormErrors, issue: any) => {
        acc[issue.path.join('.')] = issue.message
        return acc
      }, {})
    }

    const result = (schema as FormStandardSchema)['~standard'].validate(values)
    if (result instanceof Promise) {
      return result.then(getStandardSchemaErrors)
    }

    const errors = getStandardSchemaErrors(result)
    return sync === false ? Promise.resolve(errors) : errors
  }
}

export const zodResolver = schemaResolver
export const yupResolver = schemaResolver
export const superstructResolver = schemaResolver
export const joiResolver = schemaResolver
