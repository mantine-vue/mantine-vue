import { toRaw } from 'vue'

export function areFormValuesEqual(a: any, b: any): boolean {
  if (toRaw(a) === toRaw(b)) {
    return true
  }

  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    return Number.isNaN(a) && Number.isNaN(b)
  }

  // Contents of files cannot be compared synchronously
  if (a.constructor !== b.constructor || (typeof Blob !== 'undefined' && a instanceof Blob)) {
    return false
  }

  if (Array.isArray(a)) {
    return a.length === b.length && a.every((item, index) => areFormValuesEqual(item, b[index]))
  }

  if (a.valueOf !== Object.prototype.valueOf) {
    return areFormValuesEqual(a.valueOf(), b.valueOf())
  }

  if (a.toString !== Object.prototype.toString) {
    return a.toString() === b.toString()
  }

  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && areFormValuesEqual(a[key], b[key]))
  )
}
