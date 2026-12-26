import { ref, shallowRef } from 'vue'
import {
  createAnnotation,
  eraseInk,
  hitTest,
  isMovable,
  moveAnnotation,
  resizeAnnotation,
  simplifyPath,
} from '../core/annotations'
import {
  applyMatrix,
  distance,
  getBounds,
  getCenter,
  getPageMatrix,
  intersects,
  invertMatrix,
  mergeLineRects,
  normalizeAngle,
  rotatePoint,
  snapToAngle,
} from '../core/geometry'
import { clamp } from '../core/utils'
import type { PdfAnnotation, PdfAnnotationInput, PdfPoint, PdfRect } from '../types'
import { FIELD_SIZES } from './create-forms'
import { TEXT_TOOLS, TOOL_TYPES, type PdfTool, type PdfUi } from './create-ui'
import type { PdfController } from './use-pdf-viewer'

/** Handle of a selection: a corner or edge, the rotation, or a point of a line. */
export type PdfHandle = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw' | 'rotate' | number

interface Session {
  pointerId: number
  pageId: string
  start: PdfPoint
  current: PdfPoint
  client: { x: number; y: number }
  moved: boolean
  move: (point: PdfPoint, event: PointerEvent) => void
  end: (cancelled: boolean, event: PointerEvent | null) => void
}

const BOX_TOOLS: readonly PdfTool[] = [
  'rectangle',
  'ellipse',
  'text',
  'link',
  'field',
  'crop',
  'redactArea',
  'marqueeZoom',
  'snapshot',
  'digitalSignature',
]
const LINE_TOOLS: readonly PdfTool[] = ['line', 'arrow', 'distance']
const POINT_TOOLS: readonly PdfTool[] = ['polyline', 'polygon', 'cloud', 'perimeter', 'area']
const PLACE_TOOLS: readonly PdfTool[] = ['stamp', 'image', 'signature']

const boxOf = (a: PdfPoint, b: PdfPoint): PdfRect => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
})

/** New bounds while a handle is dragged. The opposite side stays where it is. */
export function dragHandle(
  rect: PdfRect,
  handle: string,
  point: PdfPoint,
  { ratio, minimum = 4 }: { ratio?: number; minimum?: number } = {},
): PdfRect {
  let left = rect.x
  let bottom = rect.y
  let right = rect.x + rect.width
  let top = rect.y + rect.height

  if (handle.includes('w')) {
    left = Math.min(point.x, right - minimum)
  }

  if (handle.includes('e')) {
    right = Math.max(point.x, left + minimum)
  }

  if (handle.includes('s')) {
    bottom = Math.min(point.y, top - minimum)
  }

  if (handle.includes('n')) {
    top = Math.max(point.y, bottom + minimum)
  }

  let width = right - left
  let height = top - bottom

  if (ratio && handle.length === 2) {
    if (width / height > ratio) {
      height = width / ratio
    } else {
      width = height * ratio
    }

    if (handle.includes('w')) {
      left = right - width
    }

    if (handle.includes('s')) {
      bottom = top - height
    }
  }

  return { x: left, y: bottom, width, height }
}

/** Creates, selects, moves and changes everything on the pages with the pointer. */
export function createPdfTools(
  controller: PdfController,
  ui: PdfUi,
  {
    onArea,
  }: {
    /** A rectangle was drawn with a tool that is not an annotation, such as the snapshot. */
    onArea: (tool: PdfTool, pageId: string, rect: PdfRect) => void
  },
) {
  const { annotations, forms, view, core } = controller

  /** Annotation that is being drawn. */
  const draft = shallowRef<PdfAnnotation | null>(null)

  /** Rectangle that is being drawn with other tools. */
  const box = shallowRef<{ pageId: string; rect: PdfRect; tool: PdfTool } | null>(null)

  /** Point below the pointer, for the preview of what is placed. */
  const hover = shallowRef<{ pageId: string; at: PdfPoint } | null>(null)

  /** Text that was selected, with its places on the pages. */
  const textSelection = shallowRef<PdfTextSelection | null>(null)
  const isDragging = ref(false)
  let session: Session | null = null
  let gesture = 0
  let lastInk: { id: string; at: number; pageId: string } | null = null
  let points: PdfPoint[] = []

  /* Coordinates */

  const getMatrix = (pageId: string) => {
    const box_ = view.boxes.value[core.pageIndexes.value.get(pageId) ?? -1]

    return box_ ? getPageMatrix(box_.box, box_.rotation, view.scale.value) : null
  }

  function toPage(
    pageId: string,
    element: Element,
    event: { clientX: number; clientY: number },
  ): PdfPoint {
    const matrix = getMatrix(pageId)
    const bounds = element.getBoundingClientRect()

    // The application may scale the whole viewer with CSS.
    const ratio = bounds.width / ((element as HTMLElement).offsetWidth || bounds.width || 1)

    return matrix
      ? applyMatrix(invertMatrix(matrix), {
          x: (event.clientX - bounds.left) / ratio,
          y: (event.clientY - bounds.top) / ratio,
        })
      : { x: 0, y: 0 }
  }

  const clampToPage = (pageId: string, point: PdfPoint): PdfPoint => {
    const rect = ui.getPageRect(pageId)

    return rect
      ? {
          x: clamp(point.x, rect.x, rect.x + rect.width),
          y: clamp(point.y, rect.y, rect.y + rect.height),
        }
      : point
  }

  /** Rotation that lets new text and images stand upright on the screen. */
  const getUpright = (pageId: string) => {
    const box_ = view.boxes.value[core.pageIndexes.value.get(pageId) ?? -1]

    return box_ ? normalizeAngle(-box_.rotation) : 0
  }

  /* Sessions */

  function begin(
    event: PointerEvent,
    pageId: string,
    element: HTMLElement,
    handlers: Partial<Pick<Session, 'move' | 'end'>>,
  ) {
    const start = toPage(pageId, element, event)

    gesture += 1
    session = {
      pointerId: event.pointerId,
      pageId,
      start,
      current: start,
      client: { x: event.clientX, y: event.clientY },
      moved: false,
      move: handlers.move ?? (() => {}),
      end: handlers.end ?? (() => {}),
    }

    const handleMove = (next: PointerEvent) => {
      if (!session || next.pointerId !== session.pointerId) {
        return
      }

      if (
        !session.moved &&
        Math.hypot(next.clientX - session.client.x, next.clientY - session.client.y) < 3
      ) {
        return
      }

      session.moved = true
      isDragging.value = true
      session.current = toPage(pageId, element, next)
      session.move(session.current, next)
    }
    const finish = (cancelled: boolean, next: PointerEvent | null) => {
      const current = session

      stop()

      if (current) {
        current.end(cancelled, next)
      }
    }
    const handleUp = (next: PointerEvent) => {
      if (next.pointerId === event.pointerId) {
        finish(false, next)
      }
    }
    const handleCancel = (next: PointerEvent) => {
      if (next.pointerId === event.pointerId) {
        finish(true, next)
      }
    }
    const handleKey = (next: KeyboardEvent) => {
      if (next.key === 'Escape') {
        next.preventDefault()
        next.stopPropagation()
        finish(true, null)
      }
    }
    const stop = () => {
      session = null
      isDragging.value = false
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleCancel)
      window.removeEventListener('keydown', handleKey, true)
      abort = null
    }

    abort = () => finish(true, null)
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    window.addEventListener('keydown', handleKey, true)
  }

  let abort: (() => void) | null = null

  /** Adds an annotation, and reports it. */
  function add(input: PdfAnnotationInput, { select = true }: { select?: boolean } = {}) {
    try {
      const [annotation] = annotations.add(input)

      ui.finishTool()

      if (select && annotation && ui.tool.value === 'select') {
        annotations.select(annotation.id)
      }

      return annotation
    } catch (error) {
      core.fail(error)

      return undefined
    }
  }

  const getStyle = (tool: PdfTool): PdfAnnotationInput['style'] =>
    tool === 'arrow'
      ? { lineEndings: ['none', 'closedArrow'] }
      : tool === 'distance'
        ? { lineEndings: ['butt', 'butt'], strokeWidth: 1 }
        : tool === 'cloud'
          ? { cloudy: true }
          : tool === 'perimeter' || tool === 'area'
            ? { strokeWidth: 1 }
            : undefined

  const getMeasurement = (tool: PdfTool): PdfAnnotation['measurement'] =>
    tool === 'distance' || tool === 'perimeter' || tool === 'area'
      ? { kind: tool, scale: ui.measurementScale.value }
      : undefined

  function createDraft(tool: PdfTool, pageId: string, changes: Partial<PdfAnnotationInput>) {
    const type = TOOL_TYPES[tool]!

    return createAnnotation(
      { type, pageId, measurement: getMeasurement(tool), ...changes, id: 'draft' },
      { ...annotations.styles.value[type], ...getStyle(tool) },
    )
  }

  const toInput = ({
    id: _id,
    createdAt: _at,
    modifiedAt: _mod,
    ...rest
  }: PdfAnnotation): PdfAnnotationInput => rest

  /* Tools */

  function startInk(event: PointerEvent, pageId: string, element: HTMLElement) {
    const line = [toPage(pageId, element, event)]
    const show = () => {
      draft.value = createDraft('ink', pageId, { paths: [[...line]] })
    }

    begin(event, pageId, element, {
      move(_, next) {
        const events = next.getCoalescedEvents?.() ?? []

        ;(events.length > 0 ? events : [next]).forEach((item) =>
          line.push(clampToPage(pageId, toPage(pageId, element, item))),
        )
        show()
      },
      end(cancelled) {
        draft.value = null

        if (cancelled) {
          return
        }

        const path = simplifyPath(line)
        const previous = lastInk && annotations.get(lastInk.id)

        // Strokes that follow each other belong together, such as the letters of a word.
        if (previous?.paths && lastInk!.pageId === pageId && Date.now() - lastInk!.at < 1000) {
          annotations.update(
            previous.id,
            { paths: [...previous.paths, path] },
            { mergeKey: `ink:${previous.id}`, type: 'annotation:add' },
          )
          lastInk = { id: previous.id, at: Date.now(), pageId }
          return
        }

        try {
          const [annotation] = annotations.add({ type: 'ink', pageId, paths: [path] })

          lastInk = annotation ? { id: annotation.id, at: Date.now(), pageId } : null
        } catch (error) {
          core.fail(error)
        }
      },
    })
  }

  function startEraser(event: PointerEvent, pageId: string, element: HTMLElement) {
    const key = `erase:${(gesture += 1)}`

    const erase = (point: PdfPoint) => {
      const radius = 6 / view.scale.value

      annotations.forPage(pageId).forEach((annotation) => {
        if (
          annotation.type !== 'ink' ||
          annotation.locked ||
          !core.can('annotation:edit', annotation)
        ) {
          return
        }

        const paths = eraseInk(annotation.paths ?? [], point, radius)

        if (paths?.length === 0) {
          annotations.remove(annotation.id)
        } else if (paths) {
          annotations.update(annotation.id, { paths }, { mergeKey: key, type: 'annotation:erase' })
        }
      })
    }

    begin(event, pageId, element, { move: erase, end: () => {} })
    erase(toPage(pageId, element, event))
  }

  function startBox(tool: PdfTool, event: PointerEvent, pageId: string, element: HTMLElement) {
    const start = clampToPage(pageId, toPage(pageId, element, event))
    let rect: PdfRect | null = null

    begin(event, pageId, element, {
      move(point, next) {
        let end = clampToPage(pageId, point)

        if (next.shiftKey && ['rectangle', 'ellipse', 'field'].includes(tool)) {
          const size = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y))

          end = {
            x: start.x + size * Math.sign(end.x - start.x || 1),
            y: start.y + size * Math.sign(end.y - start.y || 1),
          }
        }

        rect = boxOf(start, end)

        if (tool === 'rectangle' || tool === 'ellipse') {
          draft.value = createDraft(tool, pageId, { rect })
        } else {
          box.value = { pageId, rect, tool }
        }
      },
      end(cancelled) {
        draft.value = null
        box.value = null

        if (!cancelled) {
          const isLarge = !!rect && rect.width > 3 && rect.height > 3

          finishBox(tool, pageId, isLarge ? rect! : null, start)
        }
      },
    })
  }

  /** Creates what a rectangle was drawn for. A click without one uses the usual size. */
  function finishBox(tool: PdfTool, pageId: string, rect: PdfRect | null, at: PdfPoint) {
    const centered = (width: number, height: number): PdfRect =>
      rect ?? { x: at.x, y: at.y - height, width, height }

    if (tool === 'rectangle' || tool === 'ellipse') {
      if (rect) {
        const { style, type } = createDraft(tool, pageId, { rect })

        add({ type, pageId, rect, style })
      }
    } else if (tool === 'text') {
      const annotation = add({
        type: 'text',
        pageId,
        rect: centered(160, 28),
        rotation: getUpright(pageId),
        text: '',
      })

      if (annotation) {
        annotations.select(annotation.id)
        annotations.editingId.value = annotation.id
      }
    } else if (tool === 'field') {
      const type = ui.fieldType.value
      const size = FIELD_SIZES[type]

      try {
        forms.add({ type, pageId, rect: centered(size.width, size.height) })
        ui.finishTool()
      } catch (error) {
        core.fail(error)
      }
    } else if (tool === 'redactArea') {
      if (rect) {
        add({ type: 'redaction', pageId, rects: [rect] }, { select: false })
      }
    } else if (rect) {
      onArea(tool, pageId, rect)
    }
  }

  function startLine(tool: PdfTool, event: PointerEvent, pageId: string, element: HTMLElement) {
    const start = clampToPage(pageId, toPage(pageId, element, event))
    let end: PdfPoint | null = null

    begin(event, pageId, element, {
      move(point, next) {
        end = clampToPage(pageId, next.shiftKey ? snapToAngle(start, point) : point)
        draft.value = createDraft(tool, pageId, { paths: [[start, end]] })
      },
      end(cancelled) {
        const current = draft.value

        draft.value = null

        if (!cancelled && current && end && distance(start, end) > 3) {
          add(toInput(current))
        }
      },
    })
  }

  function addPoint(tool: PdfTool, pageId: string, point: PdfPoint, isLast: boolean) {
    if (draft.value && draft.value.pageId !== pageId) {
      return
    }

    const isClosing =
      points.length > 2 && distance(points[0]!, point) < 8 / view.scale.value && tool !== 'polyline'

    if (isLast || isClosing) {
      finishShape()
      return
    }

    points = [...points, point]
    draft.value = createDraft(tool, pageId, { paths: [[...points, point]] })
  }

  /** Completes a polygon or path. */
  function finishShape() {
    const current = draft.value
    // A double click adds the last point twice.
    const path = points.filter(
      (point, index) => index === 0 || distance(point, points[index - 1]!) > 1,
    )
    const minimum = current?.type === 'polygon' ? 3 : 2

    points = []
    draft.value = null

    if (current && path.length >= minimum) {
      add(toInput({ ...current, paths: [path] }))
    }
  }

  function cancelShape() {
    const wasDrawing = points.length > 0

    points = []
    draft.value = null

    return wasDrawing
  }

  function placeNote(pageId: string, at: PdfPoint) {
    const annotation = add({
      type: 'note',
      pageId,
      rect: { x: at.x, y: at.y - 20, width: 20, height: 20 },
      text: '',
    })

    if (annotation) {
      annotations.select(annotation.id)
      ui.panel.value = 'comments'
      annotations.editingId.value = annotation.id
    }
  }

  function placeImage(tool: PdfTool, pageId: string, at: PdfPoint) {
    const item = ui.placement.value

    if (!item) {
      if (tool === 'stamp' || tool === 'signature') {
        ui.dialog.value = tool
      }

      return
    }

    const page = ui.getPageRect(pageId)
    const scale = page
      ? Math.min(1, (page.width * 0.9) / item.width, (page.height * 0.9) / item.height)
      : 1
    const width = item.width * scale
    const height = item.height * scale

    add({
      type: TOOL_TYPES[tool]!,
      pageId,
      image: item.image,
      text: item.text,
      rotation: getUpright(pageId),
      rect: { x: at.x - width / 2, y: at.y - height / 2, width, height },
      ...(item.color ? { style: { color: item.color } } : undefined),
    })
  }

  /* Selection */

  function findAt(pageId: string, point: PdfPoint) {
    const tolerance = 4 / view.scale.value

    return annotations
      .forPage(pageId)
      .filter((annotation) => annotation.type !== 'other' || !!annotation.text)
      .reverse()
      .find((annotation) => hitTest(annotation, point, tolerance))
  }

  const canEdit = (annotation: PdfAnnotation) =>
    !annotation.locked && core.can('annotation:edit', annotation)

  function startMove(event: PointerEvent, pageId: string, element: HTMLElement) {
    const movable = annotations.selected.value.filter(
      (item) => isMovable(item) && item.pageId === pageId && canEdit(item),
    )
    const originals = new Map(movable.map((item) => [item.id, item]))
    const key = `move:${(gesture += 1)}`

    begin(event, pageId, element, {
      move(point, next) {
        const { start } = session!
        const target = next.shiftKey ? snapToAngle(start, point, 90) : point

        annotations.update(
          originals.keys(),
          (item) => moveAnnotation(originals.get(item.id)!, target.x - start.x, target.y - start.y),
          { mergeKey: key, type: 'annotation:move' },
        )
      },
      end(cancelled, next) {
        if (cancelled && next === null) {
          annotations.update(originals.keys(), (item) => originals.get(item.id)!, { mergeKey: key })
        }
      },
    })
  }

  function selectAt(event: PointerEvent, pageId: string, element: HTMLElement) {
    const point = toPage(pageId, element, event)
    const annotation = findAt(pageId, point)

    if (!annotation) {
      if (!event.shiftKey) {
        annotations.select(null)
        forms.select(null)
      }

      return
    }

    const isSelected = annotations.selection.value.has(annotation.id)

    // A markup lies on text, which can still be selected by dragging.
    if (!isMovable(annotation) || !canEdit(annotation)) {
      begin(event, pageId, element, {
        end(cancelled, next) {
          if (!cancelled && next && distance(point, toPage(pageId, element, next)) < 3) {
            annotations.select(annotation.id, { toggle: next.shiftKey })
          }
        },
      })
      return
    }

    if (event.pointerType !== 'touch') {
      event.preventDefault()
    }

    if (event.shiftKey) {
      annotations.select(annotation.id, { toggle: true })
      return
    }

    if (event.pointerType === 'touch' && !isSelected) {
      // The first touch selects, since it may also be the start of scrolling.
      begin(event, pageId, element, {
        end(cancelled) {
          if (!cancelled) {
            annotations.select(annotation.id)
          }
        },
      })
      return
    }

    if (!isSelected) {
      annotations.select(annotation.id)
    }

    startMove(event, pageId, element)
  }

  /** Changes the size, the rotation or a point of an annotation. */
  function startHandle(event: PointerEvent, id: string, handle: PdfHandle, element: HTMLElement) {
    const original = annotations.get(id)

    if (!original) {
      return
    }

    event.preventDefault()
    event.stopPropagation()

    const { rect, rotation = 0, pageId } = original
    const center = getCenter(rect)
    const key = `resize:${(gesture += 1)}`
    const options = { mergeKey: key, type: 'annotation:resize' }

    begin(event, pageId, element, {
      move(point, next) {
        if (handle === 'rotate') {
          const base = getUpright(pageId)
          const angle = (Math.atan2(point.x - center.x, point.y - center.y) * 180) / Math.PI
          const step = next.shiftKey ? 15 : 1
          const relative = normalizeAngle(Math.round((angle - base) / step) * step)
          // Snap rotations close to a quarter turn.
          const nearest = Math.round(relative / 90) * 90

          annotations.update(
            id,
            {
              ...original,
              rotation: normalizeAngle(
                (Math.abs(relative - nearest) < 4 ? nearest : relative) + base,
              ),
            },
            options,
          )
          return
        }

        if (typeof handle === 'number') {
          const paths = original.paths!.map((path) => [...path])
          const path = paths[0]!
          const neighbor = path[handle === 0 ? 1 : handle - 1]!

          path[handle] = clampToPage(pageId, next.shiftKey ? snapToAngle(neighbor, point) : point)
          annotations.update(id, { ...original, paths }, options)
          return
        }

        const local = rotation ? rotatePoint(point, center, -rotation) : point
        const keepsRatio = ['image', 'signature'].includes(original.type) !== next.shiftKey
        const resized = dragHandle(rect, handle, local, {
          ratio: keepsRatio ? rect.width / rect.height : undefined,
        })

        annotations.update(
          id,
          () => {
            if (!rotation) {
              return resizeAnnotation(original, resized)
            }

            // The rotation is around the center, which moves. The opposite side has to stay.
            const nextCenter = rotatePoint(getCenter(resized), center, rotation)

            return resizeAnnotation(original, {
              ...resized,
              x: nextCenter.x - resized.width / 2,
              y: nextCenter.y - resized.height / 2,
            })
          },
          options,
        )
      },
      end(cancelled, next) {
        if (cancelled && next === null) {
          annotations.update(id, () => original, options)
        }
      },
    })
  }

  /* Fields */

  function startField(
    event: PointerEvent,
    fieldId: string,
    widgetId: string,
    handle: string | null,
    element: HTMLElement,
  ) {
    const field = forms.get(fieldId)
    const widget = field?.widgets.find(({ id }) => id === widgetId)

    if (!field || !widget) {
      return
    }

    event.preventDefault()
    event.stopPropagation()

    if (!handle && event.shiftKey) {
      forms.select(fieldId, { toggle: true })
      return
    }

    if (!forms.selection.value.has(fieldId)) {
      forms.select(fieldId)
    }

    const key = `field:${(gesture += 1)}`
    const { rect, pageId } = widget
    const others = handle
      ? []
      : forms.selected.value.flatMap((item) =>
          item.widgets
            .filter(
              (other) => other.pageId === pageId && (item.id !== fieldId || other.id === widgetId),
            )
            .map((other) => ({ field: item.id, widget: other.id, rect: other.rect })),
        )

    begin(event, pageId, element, {
      move(point, next) {
        const { start } = session!

        try {
          if (handle) {
            forms.setWidgetRect(
              fieldId,
              widgetId,
              dragHandle(rect, handle, point, {
                minimum: 6,
                ratio: next.shiftKey ? rect.width / rect.height : undefined,
              }),
              key,
            )
            return
          }

          let dx = point.x - start.x
          let dy = point.y - start.y
          const guide = next.altKey
            ? null
            : getSnap(
                pageId,
                { ...rect, x: rect.x + dx, y: rect.y + dy },
                others.map(({ widget: id }) => id),
              )

          dx += guide?.dx ?? 0
          dy += guide?.dy ?? 0
          guides.value = guide ? { pageId, x: guide.x, y: guide.y } : null
          others.forEach((item) =>
            forms.setWidgetRect(
              item.field,
              item.widget,
              { ...item.rect, x: item.rect.x + dx, y: item.rect.y + dy },
              key,
            ),
          )
        } catch (error) {
          abort?.()
          core.fail(error)
        }
      },
      end(cancelled, next) {
        guides.value = null

        if (cancelled && next === null) {
          if (handle) {
            forms.setWidgetRect(fieldId, widgetId, rect, key)
          }

          others.forEach((item) => forms.setWidgetRect(item.field, item.widget, item.rect, key))
        }
      },
    })
  }

  /** Lines that show where a field is aligned with others. */
  const guides = shallowRef<{ pageId: string; x: number | null; y: number | null } | null>(null)

  function getSnap(pageId: string, rect: PdfRect, ignored: string[]) {
    const tolerance = 5 / view.scale.value
    const snap: Partial<Record<'x' | 'y', { by: number; at: number }>> = {}
    const compare = (axis: 'x' | 'y', own: number, at: number) => {
      const by = at - own

      if (Math.abs(by) < Math.min(tolerance, Math.abs(snap[axis]?.by ?? Infinity))) {
        snap[axis] = { by, at }
      }
    }

    forms.fields.value.forEach((field) =>
      field.widgets.forEach((widget) => {
        if (widget.pageId !== pageId || ignored.includes(widget.id)) {
          return
        }

        const other = widget.rect

        compare('x', rect.x, other.x)
        compare('x', rect.x + rect.width, other.x + other.width)
        compare('y', rect.y, other.y)
        compare('y', rect.y + rect.height, other.y + other.height)
      }),
    )

    return {
      dx: snap.x?.by ?? 0,
      dy: snap.y?.by ?? 0,
      x: snap.x?.at ?? null,
      y: snap.y?.at ?? null,
    }
  }

  /** Changes the visible part of a page. */
  function startCrop(event: PointerEvent, handle: string, element: HTMLElement) {
    const { value } = ui.crop

    if (!value) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    begin(event, value.pageId, element, {
      move(point) {
        if (handle === 'move') {
          const page = ui.getPageRect(value.pageId)!
          const { start } = session!

          ui.crop.value = {
            pageId: value.pageId,
            rect: {
              ...value.rect,
              x: clamp(
                value.rect.x + point.x - start.x,
                page.x,
                page.x + page.width - value.rect.width,
              ),
              y: clamp(
                value.rect.y + point.y - start.y,
                page.y,
                page.y + page.height - value.rect.height,
              ),
            },
          }
          return
        }

        ui.crop.value = {
          pageId: value.pageId,
          rect: dragHandle(value.rect, handle, clampToPage(value.pageId, point), { minimum: 20 }),
        }
      },
    })
  }

  /* Text */

  /** Reads which text is selected, and where it is on the pages. */
  function readTextSelection(root: HTMLElement | null): PdfTextSelection | null {
    const selection = window.getSelection()

    if (!root || !selection || selection.isCollapsed || selection.rangeCount === 0) {
      return null
    }

    const range = selection.getRangeAt(0)

    if (!root.contains(range.commonAncestorContainer)) {
      return null
    }

    const parts: PdfTextSelection['parts'] = []

    root.querySelectorAll<HTMLElement>('[data-page-id]').forEach((page) => {
      const layer = page.querySelector<HTMLElement>('[data-text-layer]')

      if (!layer || !range.intersectsNode(layer)) {
        return
      }

      const pageId = page.dataset.pageId!
      const rects: PdfRect[] = []

      layer.querySelectorAll('span').forEach((span) => {
        if (span.children.length > 0 || !range.intersectsNode(span) || !span.textContent) {
          return
        }

        const own = document.createRange()

        own.selectNodeContents(span)

        if (span.contains(range.startContainer)) {
          own.setStart(range.startContainer, range.startOffset)
        }

        if (span.contains(range.endContainer)) {
          own.setEnd(range.endContainer, range.endOffset)
        }

        for (const rect of own.getClientRects()) {
          if (rect.width > 0.5 && rect.height > 0.5) {
            rects.push(
              getBounds([
                toPage(pageId, page, { clientX: rect.left, clientY: rect.top }),
                toPage(pageId, page, { clientX: rect.right, clientY: rect.bottom }),
              ]),
            )
          }
        }
      })

      if (rects.length > 0) {
        // Lines of a rotated scan run from the bottom to the top.
        const isVertical =
          rects.filter(({ width, height }) => height > width * 1.5).length > rects.length / 2

        parts.push({ pageId, rects: mergeLineRects(rects, isVertical) })
      }
    })

    return parts.length > 0 ? { text: selection.toString(), parts } : null
  }

  /** Marks the selected text. */
  function markSelection(tool: PdfTool, selection = textSelection.value) {
    const type = TOOL_TYPES[tool]

    if (!selection || !type) {
      return []
    }

    try {
      const added = annotations.add(
        selection.parts.map(({ pageId, rects }) => ({
          type,
          pageId,
          rects,
          markedText: selection.text.slice(0, 2000),
        })),
      )

      window.getSelection()?.removeAllRanges()
      textSelection.value = null
      ui.announce(ui.tool.value)

      return added
    } catch (error) {
      core.fail(error)

      return []
    }
  }

  function handleTextSelected(root: HTMLElement | null) {
    const selection = readTextSelection(root)

    if (selection && TEXT_TOOLS.includes(ui.tool.value)) {
      markSelection(ui.tool.value, selection)
      return
    }

    textSelection.value = selection
  }

  /* Events of a page */

  function handlePointerDown(event: PointerEvent, pageId: string) {
    const element = event.currentTarget as HTMLElement
    const tool = ui.tool.value

    if (event.button !== 0 || session || view.presenting.value) {
      return
    }

    if ((event.target as Element).closest('[data-interactive]')) {
      return
    }

    if (tool === 'select') {
      selectAt(event, pageId, element)
      return
    }

    if (tool === 'hand' || tool === 'content' || TEXT_TOOLS.includes(tool)) {
      return
    }

    event.preventDefault()

    if (tool === 'ink') {
      startInk(event, pageId, element)
    } else if (tool === 'eraser') {
      startEraser(event, pageId, element)
    } else if (BOX_TOOLS.includes(tool)) {
      startBox(tool, event, pageId, element)
    } else if (LINE_TOOLS.includes(tool)) {
      startLine(tool, event, pageId, element)
    } else if (POINT_TOOLS.includes(tool)) {
      addPoint(tool, pageId, clampToPage(pageId, toPage(pageId, element, event)), event.detail > 1)
    } else if (tool === 'note') {
      placeNote(pageId, toPage(pageId, element, event))
    } else if (PLACE_TOOLS.includes(tool)) {
      placeImage(tool, pageId, toPage(pageId, element, event))
    } else if (tool === 'addText') {
      const at = toPage(pageId, element, event)

      onArea('addText', pageId, { ...at, width: 0, height: 0 })
    }
  }

  function handlePointerMove(event: PointerEvent, pageId: string) {
    const tool = ui.tool.value
    const element = event.currentTarget as HTMLElement

    if (PLACE_TOOLS.includes(tool) && event.pointerType !== 'touch') {
      hover.value = { pageId, at: toPage(pageId, element, event) }
    }

    if (points.length > 0 && draft.value?.pageId === pageId) {
      const point = toPage(pageId, element, event)
      const last = points.at(-1)!

      draft.value = createDraft(tool, pageId, {
        paths: [
          [...points, clampToPage(pageId, event.shiftKey ? snapToAngle(last, point) : point)],
        ],
      })
    }
  }

  function handlePointerLeave() {
    hover.value = null
  }

  function handleDoubleClick(event: MouseEvent, pageId: string) {
    if (points.length > 0) {
      finishShape()
      return
    }

    if (ui.tool.value !== 'select') {
      return
    }

    const annotation = findAt(pageId, toPage(pageId, event.currentTarget as HTMLElement, event))

    if (annotation?.type === 'text' && canEdit(annotation)) {
      annotations.select(annotation.id)
      annotations.editingId.value = annotation.id
    } else if (annotation && annotation.type !== 'link') {
      annotations.select(annotation.id)
      ui.panel.value = 'comments'
    }
  }

  /** Uses the current tool in the middle of the page, for the keyboard. */
  function placeAtCenter() {
    const target = ui.getVisibleCenter()
    const tool = ui.tool.value

    if (points.length > 0) {
      finishShape()
      return true
    }

    if (!target) {
      return false
    }

    const { pageId, at } = target

    if (tool === 'note') {
      placeNote(pageId, at)
    } else if (PLACE_TOOLS.includes(tool)) {
      placeImage(tool, pageId, at)
    } else if (tool === 'text' || tool === 'field') {
      finishBox(tool, pageId, null, at)
    } else if (BOX_TOOLS.includes(tool)) {
      finishBox(tool, pageId, { x: at.x - 60, y: at.y - 40, width: 120, height: 80 }, at)
    } else if (LINE_TOOLS.includes(tool)) {
      add(
        toInput(
          createDraft(tool, pageId, {
            paths: [
              [
                { x: at.x - 60, y: at.y },
                { x: at.x + 60, y: at.y },
              ],
            ],
          }),
        ),
      )
    } else if (tool === 'addText') {
      onArea('addText', pageId, { ...at, width: 0, height: 0 })
    } else {
      return false
    }

    return true
  }

  /** Selects all annotations that a rectangle touches. */
  const selectWithin = (pageId: string, rect: PdfRect) =>
    annotations.select(
      annotations
        .forPage(pageId)
        .filter((item) => intersects(item.rect, rect))
        .map(({ id }) => id),
    )

  return {
    draft,
    box,
    hover,
    guides,
    isDragging,
    textSelection,
    handlePointerDown,
    handlePointerMove,
    handlePointerLeave,
    handleDoubleClick,
    handleTextSelected,
    startHandle,
    startMove,
    startField,
    startCrop,
    markSelection,
    placeAtCenter,
    placeNote,
    finishShape,
    cancelShape,
    selectWithin,
    getMatrix,
    toPage,
    canEdit,
  }
}

export interface PdfTextSelection {
  text: string
  parts: { pageId: string; rects: PdfRect[] }[]
}

export type PdfInteraction = ReturnType<typeof createPdfTools>
