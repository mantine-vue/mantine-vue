import { computed, ref, shallowRef, watch } from 'vue'
import {
  calculateFields,
  isFieldEmpty,
  isFieldVisible,
  validateField,
  type PdfFieldProblem,
} from '../core/form-logic'
import {
  createFdf,
  createFormCsv,
  parseFdf,
  parseFormJson,
  type PdfFormDataFormat,
} from '../core/io/form-data'
import { createXfdf, parseXfdf } from '../core/io/xfdf'
import { createId } from '../core/utils'
import type {
  PdfFieldStyle,
  PdfFieldType,
  PdfFieldValue,
  PdfFieldWidget,
  PdfFormField,
  PdfPage,
  PdfRect,
  PdfRotation,
} from '../types'
import type { PdfAnnotations } from './create-annotations'
import type { PdfCore } from './create-core'

type Values = Record<string, PdfFieldValue>

export const DEFAULT_FIELD_STYLE: PdfFieldStyle = {
  fontSize: 0,
  color: '#000000',
  background: '#edf2ff',
  borderColor: '#91a7ff',
  borderWidth: 1,
  align: 'left',
}

export const FIELD_SIZES: Record<PdfFieldType, { width: number; height: number }> = {
  text: { width: 180, height: 24 },
  number: { width: 100, height: 24 },
  date: { width: 100, height: 24 },
  checkbox: { width: 16, height: 16 },
  radio: { width: 16, height: 16 },
  dropdown: { width: 140, height: 24 },
  listbox: { width: 140, height: 70 },
  signature: { width: 180, height: 50 },
  button: { width: 100, height: 26 },
}

/** Field whose calculation and condition use the new name of another one, if they refer to it. */
function renameReferences(field: PdfFormField, from: string, to: string): PdfFormField | null {
  const { calculation, visibleWhen } = field
  const isUsed =
    calculation?.fields?.includes(from) || calculation?.expression?.includes(`{${from}}`)

  if (!isUsed && visibleWhen?.field !== from) {
    return null
  }

  return {
    ...field,
    ...(isUsed
      ? {
          calculation: {
            ...calculation!,
            ...(calculation!.fields
              ? { fields: calculation!.fields.map((name) => (name === from ? to : name)) }
              : undefined),
            ...(calculation!.expression
              ? { expression: calculation!.expression.split(`{${from}}`).join(`{${to}}`) }
              : undefined),
          },
        }
      : undefined),
    ...(visibleWhen?.field === from ? { visibleWhen: { ...visibleWhen, field: to } } : undefined),
  }
}

export function createPdfForms(core: PdfCore, annotations: PdfAnnotations) {
  const { state, files, revision } = core
  const selection = shallowRef<ReadonlySet<string>>(new Set())
  const isLoaded = ref(false)

  /** Fields that were changed or checked, whose problems are shown. */
  const touched = shallowRef<ReadonlySet<string>>(new Set())

  /** Pages of the file that the fields belong to. Copies of a page have no fields of their own. */
  const fieldPages = computed(() => {
    const seen = new Set<number>()

    return state.value.pages.filter((page) => {
      if (page.source === null || page.source !== state.value.source || seen.has(page.index)) {
        return false
      }

      seen.add(page.index)

      return true
    })
  })

  async function load() {
    const { file } = core

    if (!file.value || isLoaded.value) {
      return
    }

    const current = file.value

    try {
      const indexes = new Set(await current.document.getFieldPages())

      await Promise.all(
        fieldPages.value
          .filter(({ index }) => indexes.has(index))
          .map((page) => annotations.load(page)),
      )

      if (indexes.size > 0) {
        await core.inspect().catch(() => null)
      }
    } catch {
      // The pages load their fields when they are shown.
    }

    isLoaded.value = file.value === current
  }

  watch(
    [() => core.status.value, core.file],
    ([status]) => {
      isLoaded.value = false
      selection.value = new Set()
      touched.value = new Set()

      if (status === 'ready') {
        void load()
      }
    },
    { flush: 'post' },
  )

  /** References of the fields on a page, which the viewer draws itself. */
  const getWidgetRefs = (page: PdfPage): string[] => {
    void revision.value

    // Copies of a page show the fields as a picture.
    if (page.source === null || !fieldPages.value.some(({ id }) => id === page.id)) {
      return []
    }

    return (
      files
        .get(page.source)
        ?.annotations.get(page.index)
        ?.fields.map(({ ref: own }) => own) ?? []
    )
  }

  /** Fields and values of the file. */
  const originals = computed(() => {
    void revision.value

    const fields = new Map<string, PdfFormField>()
    const values: Values = {}
    const file = core.file.value
    const signed = new Set(file?.inspection?.signedFields)

    fieldPages.value.forEach((page) =>
      file?.annotations.get(page.index)?.fields.forEach((item) => {
        const widget: PdfFieldWidget = {
          id: `${page.id}/${item.ref}`,
          pageId: page.id,
          rect: item.rect,
          ...(item.exportValue === undefined ? undefined : { value: item.exportValue }),
          ...(item.rotation ? { rotation: item.rotation as PdfRotation } : undefined),
          origin: { ref: item.ref, index: item.index },
        }
        const { name } = item.field
        const current = fields.get(name)

        if (current) {
          current.widgets.push(widget)
        } else {
          fields.set(name, {
            ...item.field,
            id: name,
            widgets: [widget],
            ...(signed.has(name) ? { signed: true } : undefined),
          })
        }

        // Every check box of a group reports only its own value.
        if (!current || item.value === true) {
          values[name] = item.value
        }
      }),
    )

    return { fields, values }
  })

  const fields = computed(() => {
    const changes = state.value.fields
    const pageIds = core.pageIndexes.value
    const result = [...originals.value.fields.values()].flatMap((field) => {
      const change = changes[field.id]

      return change === null ? [] : [change ?? field]
    })

    Object.values(changes).forEach((field) => {
      if (field && !originals.value.fields.has(field.id)) {
        result.push(field)
      }
    })

    return result
      .map((field) =>
        field.widgets.every(({ pageId }) => pageIds.has(pageId))
          ? field
          : { ...field, widgets: field.widgets.filter(({ pageId }) => pageIds.has(pageId)) },
      )
      .filter(({ widgets }) => widgets.length > 0)
  })
  const byId = computed(() => new Map(fields.value.map((field) => [field.id, field])))
  const byName = computed(() => new Map(fields.value.map((field) => [field.name, field])))

  /** Values without the calculated ones. */
  const entered = computed<Values>(() => {
    const result: Values = {}

    fields.value.forEach((field) => {
      const original = originals.value.values[field.origin?.name ?? field.name]

      result[field.name] =
        field.name in state.value.values
          ? state.value.values[field.name]!
          : (original ?? field.defaultValue ?? null)
    })

    return result
  })
  const values = computed<Values>(() => ({
    ...entered.value,
    ...calculateFields(fields.value, entered.value),
  }))

  const isVisible = (field: PdfFormField) => !field.hidden && isFieldVisible(field, values.value)

  /** Whether a signature was placed on a field. */
  const isSigned = (field: PdfFormField) =>
    !!field.signed ||
    annotations.all.value.some(
      ({ type, data }) => type === 'signature' && data?.field === field.name,
    )

  const problems = computed(() => {
    const result = new Map<string, PdfFieldProblem>()

    fields.value.forEach((field) => {
      if (!isVisible(field) || field.readOnly) {
        return
      }

      const problem =
        field.type === 'signature'
          ? field.required && !isSigned(field)
            ? ('required' as const)
            : null
          : validateField(field, values.value[field.name])

      if (problem) {
        result.set(field.name, problem)
      }
    })

    return result
  })

  /** Checks all fields. Returns the names of those that are not valid. */
  function validate(): string[] {
    touched.value = new Set(fields.value.map(({ name }) => name))

    return [...problems.value.keys()]
  }

  const canFill = (field: PdfFormField) =>
    !field.readOnly && !field.signed && !field.calculation && core.can('fillForms')

  function setValue(name: string, value: PdfFieldValue) {
    core.assertCan('fillForms')
    touched.value = new Set([...touched.value, name])
    core.update(
      'form:fill',
      { values: { ...state.value.values, [name]: value } },
      { mergeKey: `fill:${name}`, activity: { detail: `form:fill ${name}` } },
    )
  }

  function setValues(next: Values, type = 'form:fill') {
    core.assertCan('fillForms')

    const known = Object.entries(next).filter(([name, value]) => {
      const field = byName.value.get(name)

      return (
        !!field &&
        !field.signed &&
        !['signature', 'button'].includes(field.type) &&
        value !== undefined
      )
    })

    core.update(type, {
      values: {
        ...state.value.values,
        ...Object.fromEntries(
          known.map(([name, value]) => [name, normalizeValue(byName.value.get(name)!, value)]),
        ),
      },
    })

    return known.length
  }

  /** Files store the export value of a check box, such as `Yes`. */
  function normalizeValue(field: PdfFormField, value: PdfFieldValue): PdfFieldValue {
    if (field.type === 'checkbox') {
      return typeof value === 'string'
        ? value !== '' && !/^(off|false|no|0)$/i.test(value)
        : value === true
    }

    if (field.type === 'listbox') {
      return Array.isArray(value) ? value : value ? [String(value)] : []
    }

    if (field.type === 'radio' && (value === 'Off' || value === '')) {
      return null
    }

    return Array.isArray(value) ? (value[0] ?? null) : value === null ? null : String(value)
  }

  function reset() {
    core.assertCan('fillForms')
    touched.value = new Set()
    core.update('form:reset', {
      values: Object.fromEntries(
        fields.value
          .filter(({ type, signed }) => !signed && type !== 'signature' && type !== 'button')
          .map(({ name, defaultValue, type }) => [
            name,
            defaultValue ?? (type === 'checkbox' ? false : type === 'listbox' ? [] : null),
          ]),
      ),
    })
  }

  /* Exchange */

  const exportableValues = () =>
    Object.fromEntries(
      Object.entries(values.value).filter(
        ([name]) => !['signature', 'button'].includes(byName.value.get(name)?.type ?? ''),
      ),
    )

  function exportData(format: PdfFormDataFormat): string {
    core.assertCan('export')
    core.log('export', { detail: `form:${format}` })

    const data = exportableValues()

    switch (format) {
      case 'fdf':
        return createFdf(data, core.name.value)
      case 'csv':
        return createFormCsv(data)
      case 'xfdf':
        return createXfdf({
          values: data,
          pages: core.pages.value,
          fileName: core.name.value,
        } as never)
      default:
        return JSON.stringify(data, null, 2)
    }
  }

  /** Fills in the values of a JSON, XFDF or FDF file. Returns how many fields were found. */
  function importData(source: string): number {
    const text = source.trimStart()
    const data = text.startsWith('%FDF')
      ? parseFdf(source)
      : text.startsWith('<')
        ? parseXfdf(source, core.pages.value).values
        : parseFormJson(source)

    return setValues(data, 'form:import')
  }

  /* Designer */

  const change = (
    type: string,
    entries: Record<string, PdfFormField | null>,
    changes: { values?: Values; mergeKey?: string } = {},
  ) =>
    core.update(
      type,
      {
        fields: { ...state.value.fields, ...entries },
        ...(changes.values ? { values: changes.values } : undefined),
      },
      { mergeKey: changes.mergeKey },
    )

  /** A name that no other field has. */
  function getFreeName(base: string) {
    let index = 1

    while (byName.value.has(`${base}${index}`)) {
      index += 1
    }

    return `${base}${index}`
  }

  function add(
    input: Partial<Omit<PdfFormField, 'widgets' | 'style'>> & {
      type: PdfFieldType
      pageId: string
      rect: PdfRect
      style?: Partial<PdfFieldStyle>
    },
  ): PdfFormField {
    core.assertCan('designForms')

    const { pageId, rect, style, type, ...rest } = input
    const field: PdfFormField = {
      id: createId('field'),
      name: getFreeName(type),
      type,
      ...(type === 'dropdown' || type === 'listbox'
        ? {
            options: [1, 2, 3].map((index) => ({
              value: `Option ${index}`,
              label: `Option ${index}`,
            })),
          }
        : undefined),
      ...(type === 'date' ? { format: { kind: 'date', pattern: 'yyyy-mm-dd' } } : undefined),
      tabIndex: fields.value.length + 1,
      ...rest,
      widgets: [
        {
          id: createId('widget'),
          pageId,
          rect,
          ...(type === 'checkbox'
            ? { value: 'Yes' }
            : type === 'radio'
              ? { value: 'Option 1' }
              : undefined),
        },
      ],
      style: { ...DEFAULT_FIELD_STYLE, ...style },
    }

    change('field:add', { [field.id]: field })
    select(field.id)

    return field
  }

  /** Adds another button to a group of radio buttons. */
  function addOption(id: string) {
    const field = byId.value.get(id)
    const last = field?.widgets.at(-1)

    if (!field || !last || field.type !== 'radio') {
      return
    }

    let index = field.widgets.length + 1

    while (field.widgets.some(({ value }) => value === `Option ${index}`)) {
      index += 1
    }

    update(id, {
      widgets: [
        ...field.widgets,
        {
          id: createId('widget'),
          pageId: last.pageId,
          rect: { ...last.rect, y: last.rect.y - last.rect.height - 8 },
          value: `Option ${index}`,
        },
      ],
    })
  }

  function update(
    id: string,
    changes: Partial<Omit<PdfFormField, 'style'>> & { style?: Partial<PdfFieldStyle> },
    mergeKey?: string,
  ) {
    core.assertCan('designForms')

    const field = byId.value.get(id)

    if (!field || field.signed) {
      return
    }

    // Two fields with one name would share their value.
    const name =
      changes.name && changes.name !== field.name
        ? byName.value.has(changes.name)
          ? getFreeName(changes.name)
          : changes.name
        : field.name
    const next: PdfFormField = {
      ...field,
      ...changes,
      name,
      style: { ...field.style, ...changes.style },
    }
    const entries: Record<string, PdfFormField> = { [id]: next }
    let nextValues: Values | undefined

    if (name !== field.name) {
      // Calculations and conditions of other fields follow the new name.
      fields.value.forEach((other) => {
        const renamed = renameReferences(other.id === id ? next : other, field.name, name)

        if (renamed) {
          entries[other.id] = renamed
        }
      })

      if (field.name in state.value.values) {
        const { [field.name]: value, ...rest } = state.value.values

        nextValues = { ...rest, [name]: value! }
      }
    }

    change('field:update', entries, { values: nextValues, mergeKey })
  }

  function remove(ids: Iterable<string>) {
    core.assertCan('designForms')

    const next = { ...state.value.fields }
    const nextValues = { ...state.value.values }

    for (const id of ids) {
      const field = byId.value.get(id)

      if (!field || field.signed) {
        continue
      }

      delete nextValues[field.name]

      if (field.origin) {
        next[id] = null
      } else {
        delete next[id]
      }
    }

    core.update('field:remove', { fields: next, values: nextValues })
    selection.value = new Set()
  }

  function duplicate(ids: Iterable<string> = selection.value) {
    core.assertCan('designForms')

    const entries: Record<string, PdfFormField> = {}

    for (const id of ids) {
      const field = byId.value.get(id)

      if (!field) {
        continue
      }

      const { origin: _origin, signed: _signed, ...rest } = field
      const copy: PdfFormField = {
        ...rest,
        id: createId('field'),
        name: getFreeName(`${field.name.replace(/\d+$/, '')}`),
        tabIndex: fields.value.length + Object.keys(entries).length + 1,
        widgets: field.widgets.map(({ origin: _widgetOrigin, ...widget }) => ({
          ...widget,
          id: createId('widget'),
          rect: { ...widget.rect, x: widget.rect.x + 12, y: widget.rect.y - 12 },
        })),
      }

      entries[copy.id] = copy
    }

    change('field:add', entries)
    selection.value = new Set(Object.keys(entries))
  }

  /** Moves or resizes one widget of a field. */
  function setWidgetRect(id: string, widgetId: string, rect: PdfRect, mergeKey?: string) {
    const field = byId.value.get(id)

    if (field) {
      update(
        id,
        {
          widgets: field.widgets.map((widget) =>
            widget.id === widgetId ? { ...widget, rect } : widget,
          ),
        },
        mergeKey,
      )
    }
  }

  function setTabOrder(ids: string[]) {
    core.assertCan('designForms')
    change(
      'field:order',
      Object.fromEntries(
        ids.flatMap((id, index) => {
          const field = byId.value.get(id)

          return field ? [[id, { ...field, tabIndex: index + 1 }]] : []
        }),
      ),
    )
  }

  /** Fields in the order in which the tab key reaches them. */
  const ordered = computed(() =>
    fields.value
      .map((field, index) => ({ field, index }))
      .sort(
        (a, b) =>
          (a.field.tabIndex ?? a.index + 1) - (b.field.tabIndex ?? b.index + 1) ||
          a.index - b.index,
      )
      .map(({ field }) => field),
  )

  function select(id: string | null, { toggle = false } = {}) {
    if (!toggle) {
      selection.value = new Set(id === null ? [] : [id])
      return
    }

    const next = new Set(selection.value)

    if (id !== null && !next.delete(id)) {
      next.add(id)
    }

    selection.value = next
  }

  const selected = computed(() =>
    [...selection.value].flatMap((id) => {
      const field = byId.value.get(id)

      return field ? [field] : []
    }),
  )

  /** Fields that a signer still has to fill in. */
  const getOpenFields = (signer?: string) =>
    ordered.value.filter(
      (field) =>
        isVisible(field) &&
        field.required &&
        (signer === undefined || field.signer === undefined || field.signer === signer) &&
        (field.type === 'signature' ? !isSigned(field) : isFieldEmpty(values.value[field.name])),
    )

  return {
    fields,
    ordered,
    values,
    problems,
    touched,
    isLoaded,
    selection,
    selected,
    load,
    getByName: (name: string) => byName.value.get(name),
    get: (id: string) => byId.value.get(id),
    isVisible,
    isSigned,
    canFill,
    getWidgetRefs,
    setValue,
    setValues,
    reset,
    validate,
    getOpenFields,
    exportData,
    importData,
    add,
    addOption,
    update,
    remove,
    duplicate,
    setWidgetRect,
    setTabOrder,
    select,
  }
}

export type PdfForms = ReturnType<typeof createPdfForms>
