import type { ComboboxParsedItem } from '../Combobox'
import type { Primitive } from '../../core'

interface FilterPickedTagsInput {
  data: ComboboxParsedItem<Primitive>[]
  value: string[]
}

/** Removes options that were already added as tags from the dropdown data */
export function filterPickedTags({
  data,
  value,
}: FilterPickedTagsInput): ComboboxParsedItem<Primitive>[] {
  const normalizedValue = value.map((item) => item.trim().toLowerCase())
  const isPicked = (option: { value: Primitive }) =>
    normalizedValue.includes(String(option.value).trim().toLowerCase())

  return data.flatMap<ComboboxParsedItem<Primitive>>((item) => {
    if ('group' in item) {
      return { ...item, items: item.items.filter((option) => !isPicked(option)) }
    }

    return isPicked(item) ? [] : item
  })
}
