import { defineComponent } from 'vue'
import { usePdfContext } from '../../PdfViewer.context'

/** Renders a slot of the root component from inside of a part. */
export const PdfSlot = defineComponent({
  name: 'PdfSlot',
  inheritAttrs: false,
  props: {
    name: { type: String, required: true },
    payload: { type: Object, default: undefined },
  },
  setup(props) {
    const { slots } = usePdfContext()

    return () => slots[props.name]?.(props.payload)
  },
})
