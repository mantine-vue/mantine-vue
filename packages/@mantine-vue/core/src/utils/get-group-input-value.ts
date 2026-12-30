import { isPrimitive, type Primitive } from '@mantine-vue/utils'

/** Returns the original value of the group item, the DOM event only has its string representation */
export function getGroupInputValue(event: Event | Primitive, inputValue?: unknown): Primitive {
  if (isPrimitive(event)) {
    return event
  }

  return isPrimitive(inputValue) ? inputValue : (event.currentTarget as HTMLInputElement).value
}
