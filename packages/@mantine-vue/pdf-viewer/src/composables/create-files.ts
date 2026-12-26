/** Opens the file dialog of the browser. Resolves with no files when it is closed. */
export function pickFile(accept: string, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')

    input.type = 'file'
    input.accept = accept
    input.multiple = multiple
    input.style.display = 'none'
    input.addEventListener('change', () => {
      resolve([...(input.files ?? [])])
      input.remove()
    })
    input.addEventListener('cancel', () => {
      resolve([])
      input.remove()
    })
    // Some browsers ignore inputs that are not part of the page.
    document.body.append(input)
    input.click()
  })
}

/** Reads an image as PNG or JPEG, which are the formats a PDF can contain. */
export async function readImage(
  file: Blob,
  maximum = 2000,
): Promise<{ image: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maximum / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')

  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  // Photos are much smaller as JPEG, but only PNG can be transparent.
  const image =
    file.type === 'image/jpeg'
      ? canvas.toDataURL('image/jpeg', 0.92)
      : canvas.toDataURL('image/png')

  return { image, width: canvas.width, height: canvas.height }
}
