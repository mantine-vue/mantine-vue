export function getInputValue(input: any, type: 'input' | 'checkbox' | 'radio') {
  if (typeof input === 'function') {
    return input
  }

  const target = input?.currentTarget ?? input?.target

  if (target) {
    if (type === 'checkbox' || target.type === 'checkbox') {
      return target.checked
    }

    return target.value
  }

  return input
}
