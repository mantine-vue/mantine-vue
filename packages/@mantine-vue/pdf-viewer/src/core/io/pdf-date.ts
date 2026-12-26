const pad = (value: number) => String(value).padStart(2, '0')

/** PDF date such as `D:20300401120000Z`. */
export function toPdfDate(iso: string | undefined) {
  const date = new Date(iso ?? Date.now())
  const valid = Number.isNaN(date.getTime()) ? new Date() : date

  return `D:${valid.getUTCFullYear()}${pad(valid.getUTCMonth() + 1)}${pad(valid.getUTCDate())}${pad(valid.getUTCHours())}${pad(valid.getUTCMinutes())}${pad(valid.getUTCSeconds())}Z`
}

/** ISO date of a PDF date, or `undefined`. */
export function fromPdfDate(value: string | null | undefined): string | undefined {
  const match =
    /^(?:D:)?(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(?:([+-])(\d{2})'?(\d{2})?|Z)?/.exec(
      value ?? '',
    )

  if (!match) {
    return undefined
  }

  const [, year, month = '01', day = '01', hour = '00', minute = '00', second = '00'] = match
  const offset = match[7]
    ? (match[7] === '-' ? 1 : -1) * (Number(match[8]) * 60 + Number(match[9] ?? 0))
    : 0
  const time = Date.UTC(+year!, +month - 1, +day, +hour, +minute + offset, +second)

  return Number.isNaN(time) ? undefined : new Date(time).toISOString()
}
