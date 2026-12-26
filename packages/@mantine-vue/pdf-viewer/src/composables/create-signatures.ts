import { computed, ref, shallowRef, watch } from 'vue'
import { fitInto } from '../core/geometry'
import { createId, isEmbeddableImage } from '../core/utils'
import type { PdfSignOptions } from '../engine/types'
import {
  PdfError,
  type PdfAnnotation,
  type PdfPoint,
  type PdfRect,
  type PdfSavedSignature,
  type PdfSignatureInfo,
} from '../types'
import type { PdfAnnotations } from './create-annotations'
import type { PdfCore } from './create-core'
import type { PdfForms } from './create-forms'

/** Where signatures of the user are kept. Only in memory by default. */
export interface PdfSignatureStorage {
  load: () => PdfSavedSignature[] | Promise<PdfSavedSignature[]>
  save: (signatures: PdfSavedSignature[]) => void | Promise<void>
}

export interface PdfSignaturesOptions {
  signatureStorage?: PdfSignatureStorage

  /** Certificates that signatures are checked against, as DER or PEM. */
  trustedCertificates?: () => (Uint8Array | string)[] | undefined
}

export interface PdfDigitalSignOptions extends Omit<PdfSignOptions, 'placement'> {
  /** Page and place of a visible signature. */
  placement?: { pageId: string; rect: PdfRect }
}

export function createPdfSignatures(
  core: PdfCore,
  annotations: PdfAnnotations,
  forms: PdfForms,
  { signatureStorage, trustedCertificates }: PdfSignaturesOptions,
) {
  const saved = shallowRef<PdfSavedSignature[]>([])
  const verified = shallowRef<PdfSignatureInfo[] | null>(null)
  const isVerifying = ref(false)

  async function loadSaved() {
    try {
      saved.value = ((await signatureStorage?.load()) ?? saved.value).filter(({ image }) =>
        isEmbeddableImage(image),
      )
    } catch (error) {
      core.fail(error)
    }
  }

  function setSaved(next: PdfSavedSignature[]) {
    saved.value = next
    Promise.resolve()
      .then(() => signatureStorage?.save(next))
      .catch(core.fail)
  }

  /** Keeps a signature, so that it can be used again. */
  function save(input: Omit<PdfSavedSignature, 'id'>): PdfSavedSignature {
    if (!isEmbeddableImage(input.image)) {
      throw new PdfError('unsupported', 'A signature has to be a PNG or JPEG.')
    }

    const signature = { ...input, id: createId('signature') }

    setSaved([...saved.value, signature])

    return signature
  }

  const removeSaved = (id: string) => setSaved(saved.value.filter((item) => item.id !== id))

  /** Places a drawn, typed or uploaded signature on a page. */
  function place(
    signature: Omit<PdfSavedSignature, 'id'>,
    { pageId, at, width }: { pageId: string; at: PdfPoint; width?: number },
  ): PdfAnnotation {
    const size = width ?? (signature.kind === 'initials' ? 70 : 160)
    const height = (size * signature.height) / Math.max(1, signature.width)

    return annotations.add({
      type: 'signature',
      pageId,
      image: signature.image,
      rect: { x: at.x - size / 2, y: at.y - height / 2, width: size, height },
    })[0]!
  }

  /** Puts a signature into a signature field. */
  function signField(name: string, signature: Omit<PdfSavedSignature, 'id'>) {
    core.assertCan('sign')

    const field = forms.getByName(name)
    const widget = field?.widgets[0]

    if (!field || field.type !== 'signature' || !widget) {
      throw new PdfError('not-found', `There is no signature field "${name}".`)
    }

    if (field.signed) {
      throw new PdfError('failed', `The field "${name}" is signed already.`)
    }

    clearField(name)

    return annotations.add({
      type: 'signature',
      pageId: widget.pageId,
      image: signature.image,
      rect: fitInto(signature, widget.rect, field.style.borderWidth + 1),
      data: { field: name },
    })[0]!
  }

  const getFieldSignature = (name: string) =>
    annotations.all.value.find(({ type, data }) => type === 'signature' && data?.field === name)

  function clearField(name: string) {
    const current = getFieldSignature(name)

    if (current) {
      annotations.remove(current.id)
    }
  }

  /**
   * Signs the document with a certificate. The changes made so far become part of the file. Later
   * changes are added to it, which keeps the signature intact.
   */
  async function sign({ placement, ...options }: PdfDigitalSignOptions) {
    core.assertCan('sign')

    return core.run('signing', async () => {
      const pageIndex = placement && core.pageIndexes.value.get(placement.pageId)

      if (placement && pageIndex === undefined) {
        throw new PdfError('not-found', 'The page of the signature does not exist.')
      }

      const before = core.state.value
      const { protection } = before
      const password = protection
        ? (protection.ownerPassword ?? protection.userPassword)
        : protection === false
          ? undefined
          : core.file.value?.document.getPassword()
      const data = await core.write({ incremental: true })
      const result = await core.processor.sign(
        { data, password },
        {
          ...options,
          ...(placement
            ? { placement: { pageIndex: pageIndex!, rect: placement.rect } }
            : undefined),
        },
      )

      if (core.state.value !== before) {
        throw new PdfError('failed', 'The document changed while it was signed.')
      }

      // An older state would no longer match the signature.
      await core.rebase(result.data, 'sign', { keepHistory: false, password, protection: null })
      core.log('sign', { detail: options.fieldName ?? 'digital' })
      await verify()

      return result
    })
  }

  /** Checks all digital signatures of the file, as it was opened or signed. */
  async function verify(): Promise<PdfSignatureInfo[]> {
    const current = core.file.value

    if (!current) {
      verified.value = []
      return []
    }

    isVerifying.value = true

    try {
      const result = await core.processor.verify(await current.document.getData(), {
        trustedCertificates: trustedCertificates?.(),
        password: current.document.getPassword(),
      })

      if (core.file.value === current) {
        verified.value = result
      }

      core.log('verify', { detail: `${result.length}` })

      return result
    } finally {
      isVerifying.value = false
    }
  }

  /** Whether changes were made since the document was signed. */
  const hasUnsavedChanges = computed(() => !!verified.value?.length && core.isDirty.value)

  /** Everyone who has to fill in or sign a field, with what is left to do. */
  const signers = computed(() =>
    [...new Set(forms.fields.value.flatMap(({ signer }) => (signer ? [signer] : [])))].map(
      (signer) => ({
        signer,
        total: forms.fields.value.filter((field) => field.signer === signer && field.required)
          .length,
        open: forms
          .getOpenFields(signer)
          .filter((field) => field.signer === signer)
          .map(({ name }) => name),
      }),
    ),
  )

  watch(core.file, () => {
    verified.value = null
  })

  return {
    saved,
    verified,
    isVerifying,
    hasUnsavedChanges,
    signers,
    loadSaved,
    save,
    removeSaved,
    place,
    signField,
    getFieldSignature,
    clearField,
    sign,
    verify,
  }
}

export type PdfSignatures = ReturnType<typeof createPdfSignatures>
