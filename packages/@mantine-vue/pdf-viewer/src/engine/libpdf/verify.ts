import type * as Asn1 from 'asn1js'
import type * as Pki from 'pkijs'
import { fromPdfDate } from '../../core/io/pdf-date'
import type { PdfSignatureInfo, PdfSignatureProblem } from '../../types'
import type { PdfVerifyOptions } from '../types'
import { loadLibPdf, readNumbers, readText } from './context'
import { openPdf } from './write'

const OID_MESSAGE_DIGEST = '1.2.840.113549.1.9.4'
const OID_SIGNING_TIME = '1.2.840.113549.1.9.5'
const OID_TIMESTAMP = '1.2.840.113549.1.9.16.2.14'
const OID_TIMESTAMP_INFO = '1.2.840.113549.1.9.16.1.4'
const HASHES: Record<string, string> = {
  '1.3.14.3.2.26': 'SHA-1',
  '2.16.840.1.101.3.4.2.1': 'SHA-256',
  '2.16.840.1.101.3.4.2.2': 'SHA-384',
  '2.16.840.1.101.3.4.2.3': 'SHA-512',
}
const NAMES: Record<string, string> = {
  '2.5.4.3': 'CN',
  '2.5.4.10': 'O',
  '1.2.840.113549.1.9.1': 'E',
}

const copy = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer as ArrayBuffer
const isEqual = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((value, index) => value === b[index])

const digest = async (algorithm: string, data: Uint8Array) =>
  new Uint8Array(await crypto.subtle.digest(algorithm, copy(data)))

function fromHex(bytes: Uint8Array): Uint8Array | null {
  const text = new TextDecoder('latin1').decode(bytes).replace(/\s+/g, '')

  return /^[\da-f]*$/i.test(text)
    ? Uint8Array.from({ length: Math.floor(text.length / 2) }, (_, index) =>
        parseInt(text.slice(index * 2, index * 2 + 2), 16),
      )
    : null
}

const getName = (name: Pki.RelativeDistinguishedNames) => {
  const parts = new Map(
    name.typesAndValues.map((item) => [
      NAMES[item.type] ?? item.type,
      String(item.value.valueBlock.value),
    ]),
  )

  return parts.get('CN') ?? parts.get('O') ?? parts.get('E') ?? [...parts.values()][0]
}

/** The two parts of the file that a signature covers, and the signature between them. */
function readRange(data: Uint8Array, range: number[]) {
  const [start, length, next, rest] = range

  if (
    range.length !== 4 ||
    !range.every((value) => Number.isInteger(value) && value >= 0) ||
    start !== 0 ||
    next! <= length! ||
    next! + rest! > data.length ||
    // Nothing but the signature itself may be left out. Everything else could hide a change.
    data[length!] !== 0x3c ||
    data[next! - 1] !== 0x3e
  ) {
    return null
  }

  const signature = fromHex(data.subarray(length! + 1, next! - 1))

  if (!signature) {
    return null
  }

  const signed = new Uint8Array(length! + rest!)

  signed.set(data.subarray(0, length))
  signed.set(data.subarray(next, next! + rest!), length)

  return { signature, signed, end: next! + rest! }
}

function parseCertificates(
  pki: typeof Pki,
  sources: (Uint8Array | string)[],
  parsePem: (text: string) => { der: Uint8Array }[],
) {
  return sources.flatMap((source) => {
    const items = typeof source === 'string' ? parsePem(source).map(({ der }) => der) : [source]

    return items.map((item) => pki.Certificate.fromBER(copy(item)))
  })
}

async function isTrusted(
  pki: typeof Pki,
  engine: Pki.ICryptoEngine,
  certificate: Pki.Certificate,
  certificates: Pki.Certificate[],
  trusted: Pki.Certificate[],
  checkDate: Date,
) {
  const encoded = new Uint8Array(certificate.toSchema().toBER())

  if (trusted.some((item) => isEqual(new Uint8Array(item.toSchema().toBER()), encoded))) {
    return true
  }

  if (trusted.length === 0) {
    return false
  }

  try {
    const chain = new pki.CertificateChainValidationEngine({
      trustedCerts: trusted,
      // The certificate to check has to be the last one.
      certs: [...certificates.filter((item) => item !== certificate), certificate],
      checkDate,
    })

    return (await chain.verify({}, engine)).result
  } catch {
    return false
  }
}

const getSigner = (cms: Pki.SignedData, pki: typeof Pki) => {
  const id = cms.signerInfos[0]?.sid
  const certificates = (cms.certificates ?? []).filter((item) => item instanceof pki.Certificate)

  return {
    certificates,
    certificate: certificates.find((item) =>
      id instanceof pki.IssuerAndSerialNumber
        ? item.issuer.isEqual(id.issuer) && item.serialNumber.isEqual(id.serialNumber)
        : item.extensions?.some(
            (extension) =>
              extension.extnID === '2.5.29.14' &&
              !!id?.valueBlock &&
              isEqual(
                new Uint8Array(extension.extnValue.valueBlock.valueHexView.slice(-20)),
                new Uint8Array((id as Asn1.OctetString).valueBlock.valueHexView.slice(-20)),
              ),
          ),
    ),
  }
}

/** Checks a timestamp token against the data that it confirms. */
async function verifyTimestamp(
  pki: typeof Pki,
  asn1: typeof Asn1,
  engine: Pki.ICryptoEngine,
  token: ArrayBuffer,
  data: Uint8Array,
) {
  const content = pki.ContentInfo.fromBER(token)
  const cms = new pki.SignedData({ schema: content.content })

  if (cms.encapContentInfo.eContentType !== OID_TIMESTAMP_INFO || !cms.encapContentInfo.eContent) {
    throw new Error('Not a timestamp')
  }

  const info = pki.TSTInfo.fromBER(copy(new Uint8Array(cms.encapContentInfo.eContent.getValue())))
  const algorithm = HASHES[info.messageImprint.hashAlgorithm.algorithmId]
  const imprint = new Uint8Array(info.messageImprint.hashedMessage.valueBlock.valueHexView)
  const isIntact = !!algorithm && isEqual(await digest(algorithm, data), imprint)
  const { verified } = await verifySignature(
    pki,
    asn1,
    engine,
    cms,
    new Uint8Array(cms.encapContentInfo.eContent.getValue()),
  )

  return { cms, time: info.genTime, isIntact, verified }
}

/** Checks the hash of the content, and the signature over it. */
async function verifySignature(
  pki: typeof Pki,
  asn1: typeof Asn1,
  engine: Pki.ICryptoEngine,
  cms: Pki.SignedData,
  data: Uint8Array,
) {
  const [info] = cms.signerInfos
  const { certificate } = getSigner(cms, pki)
  const algorithm = HASHES[info?.digestAlgorithm.algorithmId ?? '']

  if (!info || !certificate || !algorithm || cms.signerInfos.length !== 1) {
    return { intact: false, verified: false, unsupported: true, algorithm }
  }

  const attribute = info.signedAttrs?.attributes.find(({ type }) => type === OID_MESSAGE_DIGEST)
  let intact = true
  let content = copy(data)

  if (info.signedAttrs) {
    const expected = attribute?.values[0] as Asn1.OctetString | undefined

    intact =
      !!expected &&
      isEqual(await digest(algorithm, data), new Uint8Array(expected.valueBlock.valueHexView))
    // The attributes are signed in place of the content. They are encoded as a set.
    content = new asn1.Set({
      value: info.signedAttrs.attributes.map((item) => item.toSchema()),
    }).toBER()

    if (info.signedAttrs.encodedValue.byteLength > 0) {
      content = info.signedAttrs.encodedValue
    }
  }

  let verified = false

  try {
    verified = await engine.verifyWithPublicKey(
      content,
      info.signature,
      certificate.subjectPublicKeyInfo,
      info.signatureAlgorithm,
      algorithm,
    )
  } catch {
    return { intact, verified: false, unsupported: true, algorithm }
  }

  return { intact, verified, unsupported: false, algorithm }
}

/**
 * Checks the signatures of a document. The file is read as it is, so that a change of a single
 * byte is noticed. Whether certificates were revoked is not checked.
 */
export async function verifyDocument(
  data: Uint8Array,
  { trustedCertificates = [], password }: PdfVerifyOptions = {},
): Promise<PdfSignatureInfo[]> {
  const [lib, pki, asn1] = await Promise.all([loadLibPdf(), import('pkijs'), import('asn1js')])
  const pdf = await openPdf(lib, { data, password })
  const fields = pdf.getForm()?.getSignatureFields() ?? []
  const engine = new pki.CryptoEngine({ name: 'webcrypto', crypto: globalThis.crypto })
  const trusted = parseCertificates(pki, trustedCertificates, (text) => lib.parsePem(text))
  const resolve = (ref: Parameters<typeof pdf.getObject>[0]) => pdf.getObject(ref)
  const results: { info: PdfSignatureInfo; end: number }[] = []

  for (const field of fields) {
    const dict = field.isSigned() ? field.acroField().getDict('V', resolve) : undefined

    if (!dict) {
      continue
    }

    const subFilter = dict.getName('SubFilter', resolve)?.value
    const problems = new Set<PdfSignatureProblem>()
    const info: PdfSignatureInfo = {
      fieldName: field.name,
      status: 'invalid',
      intact: false,
      trusted: false,
      certificateValid: false,
      coversWholeDocument: false,
      kind: subFilter === 'ETSI.RFC3161' ? 'timestamp' : 'signature',
      signer: readText(dict, 'Name', resolve),
      reason: readText(dict, 'Reason', resolve),
      location: readText(dict, 'Location', resolve),
      signedAt: fromPdfDate(readText(dict, 'M', resolve)),
      subFilter,
      problems: [],
    }
    const range = readRange(data, readNumbers(dict, 'ByteRange', resolve))
    let end = 0

    if (!range) {
      problems.add('modified')
    } else {
      end = range.end

      try {
        const parsed = asn1.fromBER(copy(range.signature))

        if (parsed.offset === -1) {
          throw new Error('Not a signature')
        }

        const token = parsed.result.toBER()

        if (info.kind === 'timestamp') {
          const { cms, time, isIntact, verified } = await verifyTimestamp(
            pki,
            asn1,
            engine,
            token,
            range.signed,
          )
          const { certificate, certificates } = getSigner(cms, pki)

          info.intact = isIntact
          info.timestamp = time.toISOString()
          await describe(certificate, certificates, time)

          if (!isIntact) {
            problems.add('modified')
          }

          if (!verified) {
            problems.add('signature-mismatch')
          }
        } else if (subFilter === 'adbe.pkcs7.detached' || subFilter === 'ETSI.CAdES.detached') {
          const content = pki.ContentInfo.fromBER(token)
          const cms = new pki.SignedData({ schema: content.content })
          const [signerInfo] = cms.signerInfos
          const { certificate, certificates } = getSigner(cms, pki)
          const result = await verifySignature(pki, asn1, engine, cms, range.signed)
          const signingTime = signerInfo?.signedAttrs?.attributes.find(
            ({ type }) => type === OID_SIGNING_TIME,
          )?.values[0] as Asn1.UTCTime | undefined
          const stamp = signerInfo?.unsignedAttrs?.attributes.find(
            ({ type }) => type === OID_TIMESTAMP,
          )?.values[0] as Asn1.Sequence | undefined

          info.intact = result.intact
          info.signedAt = signingTime?.toDate?.().toISOString() ?? info.signedAt

          if (stamp && signerInfo) {
            const value = new Uint8Array(signerInfo.signature.valueBlock.valueHexView)
            const confirmed = await verifyTimestamp(pki, asn1, engine, stamp.toBER(), value).catch(
              () => null,
            )

            if (confirmed?.isIntact && confirmed.verified) {
              info.timestamp = confirmed.time.toISOString()
            } else {
              problems.add('timestamp-invalid')
            }
          }

          await describe(
            certificate,
            certificates,
            new Date(info.timestamp ?? info.signedAt ?? Date.now()),
          )

          if (result.unsupported) {
            problems.add('unsupported')
          } else if (!result.verified) {
            problems.add('signature-mismatch')
          }

          if (!result.intact && !result.unsupported) {
            problems.add('modified')
          }
        } else {
          problems.add('unsupported')
        }
      } catch {
        problems.add('signature-mismatch')
      }
    }

    async function describe(
      certificate: Pki.Certificate | undefined,
      certificates: Pki.Certificate[],
      date: Date,
    ) {
      if (!certificate) {
        return
      }

      const from = certificate.notBefore.value
      const to = certificate.notAfter.value

      info.signer = getName(certificate.subject) ?? info.signer
      info.issuer = getName(certificate.issuer)
      info.validFrom = from.toISOString()
      info.validTo = to.toISOString()
      info.certificateValid = date >= from && date <= to
      info.trusted = await isTrusted(pki, engine, certificate, certificates, trusted, date)

      if (!info.certificateValid) {
        problems.add('expired')
      }

      if (!info.trusted) {
        problems.add('untrusted')
      }
    }

    info.problems = [...problems]
    results.push({ info, end })
  }

  // Later signatures are appended to the file as well, and cover the earlier ones.
  const isBroken = ({ problems }: PdfSignatureInfo) =>
    problems.some((problem) => ['modified', 'signature-mismatch', 'unsupported'].includes(problem))
  const covered = Math.max(
    0,
    ...results.filter(({ info }) => !isBroken(info)).map(({ end }) => end),
  )
  const hasTail = data
    .subarray(covered)
    .some((byte) => byte !== 0x0a && byte !== 0x0d && byte !== 0x20)

  return results
    .sort((a, b) => a.end - b.end)
    .map(({ info, end }) => {
      info.coversWholeDocument = end > 0 && end === covered && !hasTail

      if (hasTail && !isBroken(info)) {
        info.problems.push('changed-after-signing')
      }

      info.status = isBroken(info) ? 'invalid' : info.problems.length > 0 ? 'unknown' : 'valid'

      return info
    })
}
