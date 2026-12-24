const encoder = new TextEncoder()

let table: Uint32Array | null = null

function getCrc(bytes: Uint8Array) {
  if (!table) {
    table = new Uint32Array(256)

    for (let index = 0; index < 256; index += 1) {
      let value = index

      for (let bit = 0; bit < 8; bit += 1) {
        value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
      }

      table[index] = value
    }
  }

  let crc = 0xffffffff

  for (const byte of bytes) {
    crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  }

  return (crc ^ 0xffffffff) >>> 0
}

function byteStream(bytes: Uint8Array) {
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      controller.enqueue(bytes as Uint8Array<ArrayBuffer>)
      controller.close()
    },
  })
}

export async function deflate(bytes: Uint8Array, format: 'deflate' | 'deflate-raw') {
  const stream = byteStream(bytes).pipeThrough(new CompressionStream(format as CompressionFormat))

  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** 1980-01-01, the first day the format knows. The same content always gives the same file. */
const DATE = 0x21

/** Creates a zip archive, compressed by the platform. */
export async function createZip(files: Record<string, string>): Promise<Uint8Array> {
  const entries = await Promise.all(
    Object.entries(files).map(async ([name, content]) => {
      const bytes = encoder.encode(content)

      return {
        name: encoder.encode(name),
        crc: getCrc(bytes),
        size: bytes.length,
        data: await deflate(bytes, 'deflate-raw'),
      }
    }),
  )
  const parts: Uint8Array[] = []
  const directory: Uint8Array[] = []
  let offset = 0

  const createHeader = (length: number, fields: [number, number, number][]) => {
    const bytes = new Uint8Array(length)
    const view = new DataView(bytes.buffer)

    fields.forEach(([position, size, value]) =>
      size === 4 ? view.setUint32(position, value, true) : view.setUint16(position, value, true),
    )

    return bytes
  }

  entries.forEach(({ name, crc, size, data }) => {
    const local = createHeader(30, [
      [0, 4, 0x04034b50],
      [4, 2, 20],
      [6, 2, 0x0800],
      [8, 2, 8],
      [12, 2, DATE],
      [14, 4, crc],
      [18, 4, data.length],
      [22, 4, size],
      [26, 2, name.length],
    ])
    const central = createHeader(46, [
      [0, 4, 0x02014b50],
      [4, 2, 20],
      [6, 2, 20],
      [8, 2, 0x0800],
      [10, 2, 8],
      [14, 2, DATE],
      [16, 4, crc],
      [20, 4, data.length],
      [24, 4, size],
      [28, 2, name.length],
      [42, 4, offset],
    ])

    parts.push(local, name, data)
    directory.push(central, name)
    offset += local.length + name.length + data.length
  })

  const directorySize = directory.reduce((sum, part) => sum + part.length, 0)
  const end = createHeader(22, [
    [0, 4, 0x06054b50],
    [8, 2, entries.length],
    [10, 2, entries.length],
    [12, 4, directorySize],
    [16, 4, offset],
  ])

  return concat([...parts, ...directory, end])
}

export function concat(parts: readonly Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let position = 0

  parts.forEach((part) => {
    result.set(part, position)
    position += part.length
  })

  return result
}

/** Combined budget for the XML entries used by the workbook. */
const MAX_SIZE = 256 * 1024 * 1024

/** Reads the text files of a zip archive. */
export async function readZip(bytes: Uint8Array): Promise<Map<string, string>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const decoder = new TextDecoder()
  let end = bytes.length - 22

  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) {
    end -= 1
  }

  if (end < 0) {
    throw new Error('The file is not a zip archive')
  }

  const files = new Map<string, string>()
  let remaining = MAX_SIZE
  let position = view.getUint32(end + 16, true)

  for (let index = view.getUint16(end + 10, true); index > 0; index -= 1) {
    const method = view.getUint16(position + 10, true)
    const packed = view.getUint32(position + 20, true)
    const size = view.getUint32(position + 24, true)
    const nameLength = view.getUint16(position + 28, true)
    const header = view.getUint32(position + 42, true)
    const name = decoder.decode(bytes.subarray(position + 46, position + 46 + nameLength))
    const start =
      header + 30 + view.getUint16(header + 26, true) + view.getUint16(header + 28, true)
    const data = bytes.subarray(start, start + packed)

    if (/\.(xml|rels)$/i.test(name)) {
      if (size > remaining) {
        throw new Error('The workbook is too large')
      }
      if (method !== 0 && method !== 8) {
        throw new Error('Unsupported ZIP compression method')
      }

      // Check the actual output before buffering it. Archive metadata can be inaccurate.
      let length = 0
      const source = byteStream(data)
      const stream =
        method === 0
          ? source
          : source.pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat))
      const checked = stream.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array<ArrayBuffer>>({
          transform(chunk, controller) {
            length += chunk.length
            if (length > size) {
              throw new Error('Invalid ZIP entry size')
            }
            controller.enqueue(chunk as Uint8Array<ArrayBuffer>)
          },
        }),
      )
      const content = await new Response(checked).arrayBuffer()

      if (
        length !== size ||
        getCrc(new Uint8Array(content)) !== view.getUint32(position + 16, true)
      ) {
        throw new Error('Corrupt ZIP entry')
      }
      remaining -= length
      files.set(name, decoder.decode(content))
    }

    position +=
      46 + nameLength + view.getUint16(position + 30, true) + view.getUint16(position + 32, true)
  }

  return files
}
