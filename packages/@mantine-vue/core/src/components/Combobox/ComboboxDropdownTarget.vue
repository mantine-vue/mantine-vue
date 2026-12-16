<script lang="ts">
import { defineComponent, h } from 'vue'
import { PopoverTarget } from '../Popover'
import { useComboboxContext } from './Combobox.context'
import { childrenOne } from './combobox-utils'

/**
 * Anchors the dropdown without adding any combobox behaviour, for cases where the
 * element the dropdown hangs off is not the element that receives the events.
 */
export default defineComponent({
  name: 'ComboboxDropdownTarget',
  inheritAttrs: false,
  props: {
    refProp: { type: String, default: 'ref' },
  },
  setup(props, { attrs, slots }) {
    useComboboxContext()

    return () => {
      const child = childrenOne(slots, 'Combobox.DropdownTarget')
      return h(PopoverTarget, { ...attrs, refProp: props.refProp }, () => child)
    }
  },
})
</script>
