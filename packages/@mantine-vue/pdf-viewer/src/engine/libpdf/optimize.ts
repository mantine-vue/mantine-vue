import type { PdfStream } from '@libpdf/core'
import type { PdfOptimizeOptions } from '../types'
import type { WriteContext } from './context'

/** Colors of an image whose pixels can be read without a color profile. */
function getComponents(context: WriteContext, image: PdfStream) {
  const { resolve, lib } = context
  const space = image.get('ColorSpace', resolve)

  if (space instanceof lib.PdfName) {
    return { DeviceRGB: 3, DeviceGray: 1 }[space.value] ?? 0
  }

  if (space instanceof lib.PdfArray) {
    const kind = space.at(0, resolve)

    if (kind instanceof lib.PdfName && ['CalRGB', 'ICCBased'].includes(kind.value)) {
      const profile = space.at(1, resolve)
      const count = profile instanceof lib.PdfDict ? profile.getNumber('N', resolve)?.value : 3

      return kind.value === 'CalRGB' ? 3 : count === 3 || count === 1 ? count : 0
    }
  }

  return 0
}

async function readBitmap(context: WriteContext, image: PdfStream, width: number, height: number) {
  const { resolve, lib } = context
  const filter = image.get('Filter', resolve)
  const filters =
    filter instanceof lib.PdfArray
      ? filter.toArray().map((item) => (item instanceof lib.PdfName ? item.value : ''))
      : filter instanceof lib.PdfName
        ? [filter.value]
        : []
  const components = getComponents(context, image)

  if (components === 0) {
    return null
  }

  if (filters.length === 1 && filters[0] === 'DCTDecode') {
    return createImageBitmap(new Blob([image.data.slice()], { type: 'image/jpeg' }))
  }

  if (
    image.getNumber('BitsPerComponent', resolve)?.value !== 8 ||
    !filters.every((name) => name === 'FlateDecode' || name === 'LZWDecode')
  ) {
    return null
  }

  const data = image.getDecodedData()

  if (data.length < width * height * components) {
    return null
  }

  const pixels = new Uint8ClampedArray(width * height * 4)

  for (let index = 0; index < width * height; index += 1) {
    const offset = index * components

    pixels[index * 4] = data[offset]!
    pixels[index * 4 + 1] = data[components === 3 ? offset + 1 : offset]!
    pixels[index * 4 + 2] = data[components === 3 ? offset + 2 : offset]!
    pixels[index * 4 + 3] = 255
  }

  return createImageBitmap(new ImageData(pixels, width, height))
}

/** Makes photos smaller. Images with a mask, few colors or special color spaces are kept. */
export async function optimizeImages(
  context: WriteContext,
  { maxImageSize = 1600, imageQuality = 0.75 }: PdfOptimizeOptions,
) {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
    return
  }

  const { pdf, lib, resolve, name, number } = context
  const seen = new Set<object>()
  const stack: unknown[] = pdf.getPages().map(({ dict }) => dict)
  const images: PdfStream[] = []

  // Images are found through the resources of the pages.
  while (stack.length > 0) {
    const entry = stack.pop()
    const item = entry instanceof lib.PdfRef ? resolve(entry) : entry

    if (!item || typeof item !== 'object' || seen.has(item)) {
      continue
    }

    seen.add(item)

    if (item instanceof lib.PdfArray) {
      stack.push(...item.toArray())
    } else if (item instanceof lib.PdfDict) {
      if (
        item instanceof lib.PdfStream &&
        item.getName('Subtype', resolve)?.value === 'Image' &&
        !item.has('SMaskInData') &&
        !item.has('Mask') &&
        !item.has('Decode')
      ) {
        images.push(item)
      }

      for (const [key, value] of item) {
        if (!['Parent', 'P', 'Dest', 'SMask'].includes(key.value)) {
          stack.push(value)
        }
      }
    }
  }

  for (const image of images) {
    const width = image.getNumber('Width', resolve)?.value ?? 0
    const height = image.getNumber('Height', resolve)?.value ?? 0

    if (width * height < 64 * 64 || image.getBool('ImageMask', resolve)?.value) {
      continue
    }

    const bitmap = await readBitmap(context, image, width, height).catch(() => null)

    if (!bitmap) {
      continue
    }

    const scale = Math.min(1, maxImageSize / Math.max(width, height))
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(width * scale)),
      Math.max(1, Math.round(height * scale)),
    )

    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: imageQuality })
    const data = new Uint8Array(await blob.arrayBuffer())

    if (data.length < image.getEncodedData().length * 0.95) {
      image.setData(data)
      image.set('Filter', name('DCTDecode'))
      image.set('ColorSpace', name('DeviceRGB'))
      image.set('BitsPerComponent', number(8))
      image.set('Width', number(canvas.width))
      image.set('Height', number(canvas.height))
      image.delete('DecodeParms')
    }
  }
}
