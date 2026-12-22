import { defineComponent } from 'vue'
import { useKanbanContext } from '../../Kanban.context'

/** Renders a slot of the root component from inside of a part. */
export const KanbanSlot = defineComponent({
  name: 'KanbanSlot',
  inheritAttrs: false,
  props: {
    name: { type: String, required: true },
    payload: { type: Object, default: undefined },
  },
  setup(props) {
    const { slots } = useKanbanContext()

    return () => slots[props.name]?.(props.payload)
  },
})
