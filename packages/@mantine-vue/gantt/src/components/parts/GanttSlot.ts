import { defineComponent } from 'vue'
import { useGanttContext } from '../../Gantt.context'

/** Renders a slot of the root component from inside of a part. */
export const GanttSlot = defineComponent({
  name: 'GanttSlot',
  inheritAttrs: false,
  props: {
    name: { type: String, required: true },
    payload: { type: Object, default: undefined },
  },
  setup(props) {
    const { slots } = useGanttContext()

    return () => slots[props.name]?.(props.payload)
  },
})
