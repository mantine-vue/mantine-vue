import { FORM_INDEX } from './form-index'

/** List indices in `path` match `FORM_INDEX`, for example, `jobs.0.title` and `jobs.${FORM_INDEX}.title` */
export function shouldValidate(path: PropertyKey, rule: boolean | string[] | undefined) {
  if (Array.isArray(rule)) {
    const key = String(path)
    return rule.includes(key) || rule.includes(key.replace(/[.][0-9]+/g, `.${FORM_INDEX}`))
  }

  return Boolean(rule)
}
