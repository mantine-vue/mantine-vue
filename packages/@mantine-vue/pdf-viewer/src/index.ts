export * from './types'

/* Components */

export { PdfViewer } from './components/PdfViewer'
export type {
  PdfViewerCssVariables,
  PdfViewerEmits,
  PdfViewerExposed,
  PdfViewerFactory,
  PdfViewerOwnProps,
  PdfViewerProps,
  PdfViewerSlots,
  PdfViewerStylesNames,
} from './components/PdfViewer'
export { PdfPage } from './components/PdfPage'
export type {
  PdfPageEmits,
  PdfPageFactory,
  PdfPageOwnProps,
  PdfPageProps,
  PdfPageSlotPayload,
  PdfPageSlots,
  PdfPageStylesNames,
} from './components/PdfPage'
export { PdfCompare } from './components/PdfCompare'
export type {
  PdfCompareCssVariables,
  PdfCompareEmits,
  PdfCompareExposed,
  PdfCompareFactory,
  PdfCompareMode,
  PdfCompareOwnProps,
  PdfCompareProps,
  PdfCompareStylesNames,
} from './components/PdfCompare'
export { PdfWorkspace } from './components/PdfWorkspace'
export type {
  PdfWorkspaceDocument,
  PdfWorkspaceEmits,
  PdfWorkspaceExposed,
  PdfWorkspaceFactory,
  PdfWorkspaceOwnProps,
  PdfWorkspaceProps,
  PdfWorkspaceSlots,
  PdfWorkspaceStylesNames,
} from './components/PdfWorkspace'
export { PdfSignaturePad } from './components/PdfSignaturePad'
export type {
  PdfSignaturePadCssVariables,
  PdfSignaturePadEmits,
  PdfSignaturePadExposed,
  PdfSignaturePadFactory,
  PdfSignaturePadOwnProps,
  PdfSignaturePadProps,
  PdfSignaturePadStylesNames,
} from './components/PdfSignaturePad'

/* Composables */

export { usePdfViewer } from './composables/use-pdf-viewer'
export type {
  PdfController,
  PdfDraft,
  PdfDraftStorage,
  PdfPlugin,
  UsePdfViewerOptions,
} from './composables/use-pdf-viewer'
export { usePdfCompare } from './composables/use-pdf-compare'
export type {
  PdfChangeKind,
  PdfComparePart,
  PdfCompareState,
  PdfTextChange,
  UsePdfCompareOptions,
} from './composables/use-pdf-compare'
export type {
  PdfChangeEvent,
  PdfCore,
  PdfCoreOptions,
  PdfOpenRequest,
  PdfStatus,
  PdfViewerEvents,
} from './composables/create-core'
export type { PdfLocation, PdfView, PdfViewDefaults } from './composables/create-view'
export type { PdfAnnotations } from './composables/create-annotations'
export type { PdfForms } from './composables/create-forms'
export type { PdfInsertOptions, PdfPageTools } from './composables/create-pages'
export type {
  PdfContentTools,
  PdfPageEdit,
  PdfRecognizeOptions,
} from './composables/create-content'
export type { PdfSearch, PdfSearchStatus, PdfTextReader } from './composables/create-search'
export type {
  PdfRedactionMarkOptions,
  PdfSecurity,
  PdfSensitiveMatch,
} from './composables/create-security'
export type {
  PdfDigitalSignOptions,
  PdfSignatures,
  PdfSignaturesOptions,
  PdfSignatureStorage,
} from './composables/create-signatures'
export { downloadBlob } from './composables/create-output'
export type {
  PdfImageOptions,
  PdfOutput,
  PdfPrintOptions,
  PdfSaveOptions,
} from './composables/create-output'
export type { PdfSpeech } from './composables/create-speech'

/* Customization */

export { usePdfContext } from './PdfViewer.context'
export type {
  PdfConfig,
  PdfContextValue,
  PdfIconOverrides,
  PdfSections,
  PdfStamp,
} from './PdfViewer.context'
export type {
  PdfConfirmation,
  PdfDialog,
  PdfMode,
  PdfNotice,
  PdfPlacement,
  PdfSidebarPanel,
  PdfSidePanel,
  PdfTool,
  PdfUi,
} from './composables/create-ui'
export type { PdfInteraction, PdfTextSelection } from './composables/create-tools'
export { BUILT_IN_PDF_ACTIONS, DEFAULT_PDF_MORE_MENU, DEFAULT_PDF_SHORTCUTS } from './actions'
export type { PdfAction, PdfActionContext, PdfMenuItem, PdfShortcuts } from './actions'
export { DEFAULT_PDF_LABELS } from './labels'
export type { PdfLabels, PdfLabelsOverride } from './labels'
export type { PdfIconName } from './icons/icon-paths'

/* Engines */

export { configurePdfJs, createPdfJsEngine } from './engine/pdfjs'
export type { PdfJsEngineOptions } from './engine/pdfjs'
export { createLibPdfProcessor } from './engine/libpdf'
export { createPdfiumEngine } from './engine/pdfium'
export type { PdfiumEngineOptions, PdfiumModule } from './engine/pdfium'
export { createTesseractOcr } from './engine/tesseract'
export type { TesseractModule, TesseractOcrOptions } from './engine/tesseract'
export { createWorkerProcessor, exposePdfProcessor } from './engine/worker'
export type {
  PdfContentEdit,
  PdfContentEditResult,
  PdfContentEngine,
  PdfContentObject,
  PdfEngineWidget,
  PdfFontSource,
  PdfInspection,
  PdfLayer,
  PdfOcrEngine,
  PdfOpenOptions,
  PdfOptimizeOptions,
  PdfPageAnnotations,
  PdfProcessor,
  PdfProcessorSource,
  PdfRecognizedPage,
  PdfRecognizedWord,
  PdfRedactionArea,
  PdfRedactOptions,
  PdfRedactResult,
  PdfRenderDocument,
  PdfRenderEngine,
  PdfRenderOptions,
  PdfRenderSource,
  PdfRenderTask,
  PdfSanitizeOptions,
  PdfSigner,
  PdfSignOptions,
  PdfSignResult,
  PdfTextLayer,
  PdfTextLayerOptions,
  PdfTimestampAuthority,
  PdfVerifyOptions,
  PdfWriteOptions,
} from './engine/types'

/* Adapters */

export {
  createBroadcastTransport,
  createMemoryHub,
  createPdfCollaboration,
  createWebSocketTransport,
} from './adapters/collaboration'
export type {
  PdfChangeStamp,
  PdfCollaboration,
  PdfCollaborationMessage,
  PdfCollaborationOptions,
  PdfCollaborationTransport,
  PdfOperation,
  PdfPresence,
  PdfWebSocketTransportOptions,
} from './adapters/collaboration'
export { createIndexedDbDrafts, createLocalSignatureStorage } from './adapters/storage'
export type { PdfIndexedDbOptions } from './adapters/storage'
export { createPdfAuditLog, verifyPdfAuditLog } from './adapters/audit-log'
export type { PdfAuditEntry, PdfAuditLogOptions } from './adapters/audit-log'
export { createPdfAutosave, createPdfConverter, createPdfServer } from './adapters/server'
export type {
  PdfAutosaveOptions,
  PdfAutosaveStatus,
  PdfServer,
  PdfServerOptions,
  PdfVersion,
} from './adapters/server'

/* Helpers that work without a component */

export { applyChange, createDocumentState, diffStates } from './core/state'
export { createAnnotation } from './core/annotations'
export type { PdfAnnotationFilter } from './core/annotations'
export { formatPageRange, parsePageRange } from './core/pages'
export { createPdfRolePermissions } from './core/permissions'
export { detectSensitiveText } from './core/detect'
export type { PdfDetector, PdfSensitiveKind, PdfSensitiveRange } from './core/detect'
export {
  calculateFields,
  evaluateExpression,
  isFieldVisible,
  validateField,
} from './core/form-logic'
export type { PdfFieldProblem } from './core/form-logic'
export { getSafeUrl } from './core/utils'
export type { PdfPageText, PdfTextItem, PdfTextRange } from './core/search'
export type { PdfScrollMode, PdfSpread, PdfZoom } from './core/layout'
export type { PdfSignatureImage } from './core/signature-image'
