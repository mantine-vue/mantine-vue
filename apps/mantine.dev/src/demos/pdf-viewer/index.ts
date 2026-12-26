import { createVueDemo } from '@/demo'
import type { CodeDemoConfig } from '@/demo'
import type { Component } from 'vue'
import enginesCode from './pdf-engines.ts?raw'
import { playground } from './PdfViewer.demo.playground'
import AnnotationApiDemo from './PdfViewer.demo.annotationApi.vue'
import annotationApiCode from './PdfViewer.demo.annotationApi.vue?raw'
import AnnotationsDemo from './PdfViewer.demo.annotations.vue'
import annotationsCode from './PdfViewer.demo.annotations.vue?raw'
import AuditDemo from './PdfViewer.demo.audit.vue'
import auditCode from './PdfViewer.demo.audit.vue?raw'
import CollaborationDemo from './PdfViewer.demo.collaboration.vue'
import collaborationCode from './PdfViewer.demo.collaboration.vue?raw'
import CompareDemo from './PdfViewer.demo.compare.vue'
import compareCode from './PdfViewer.demo.compare.vue?raw'
import CompositionDemo from './PdfViewer.demo.composition.vue'
import compositionCode from './PdfViewer.demo.composition.vue?raw'
import DesignerDemo from './PdfViewer.demo.designer.vue'
import designerCode from './PdfViewer.demo.designer.vue?raw'
import DigitalSignatureDemo from './PdfViewer.demo.digitalSignature.vue'
import digitalSignatureCode from './PdfViewer.demo.digitalSignature.vue?raw'
import DraftsDemo from './PdfViewer.demo.drafts.vue'
import draftsCode from './PdfViewer.demo.drafts.vue?raw'
import EditingDemo from './PdfViewer.demo.editing.vue'
import editingCode from './PdfViewer.demo.editing.vue?raw'
import EngineeringDemo from './PdfViewer.demo.engineering.vue'
import engineeringCode from './PdfViewer.demo.engineering.vue?raw'
import FinanceDemo from './PdfViewer.demo.finance.vue'
import financeCode from './PdfViewer.demo.finance.vue?raw'
import FormsDemo from './PdfViewer.demo.forms.vue'
import formsCode from './PdfViewer.demo.forms.vue?raw'
import HeadlessDemo from './PdfViewer.demo.headless.vue'
import headlessCode from './PdfViewer.demo.headless.vue?raw'
import HealthcareDemo from './PdfViewer.demo.healthcare.vue'
import healthcareCode from './PdfViewer.demo.healthcare.vue?raw'
import LegalDemo from './PdfViewer.demo.legal.vue'
import legalCode from './PdfViewer.demo.legal.vue?raw'
import OrganizeDemo from './PdfViewer.demo.organize.vue'
import organizeCode from './PdfViewer.demo.organize.vue?raw'
import PageDemo from './PdfViewer.demo.page.vue'
import pageCode from './PdfViewer.demo.page.vue?raw'
import PermissionsDemo from './PdfViewer.demo.permissions.vue'
import permissionsCode from './PdfViewer.demo.permissions.vue?raw'
import RedactionDemo from './PdfViewer.demo.redaction.vue'
import redactionCode from './PdfViewer.demo.redaction.vue?raw'
import RtlDemo from './PdfViewer.demo.rtl.vue'
import rtlCode from './PdfViewer.demo.rtl.vue?raw'
import ServerDemo from './PdfViewer.demo.server.vue'
import serverCode from './PdfViewer.demo.server.vue?raw'
import SignaturePadDemo from './PdfViewer.demo.signaturePad.vue'
import signaturePadCode from './PdfViewer.demo.signaturePad.vue?raw'
import SignaturesDemo from './PdfViewer.demo.signatures.vue'
import signaturesCode from './PdfViewer.demo.signatures.vue?raw'
import StylingDemo from './PdfViewer.demo.styling.vue'
import stylingCode from './PdfViewer.demo.styling.vue?raw'
import ToolbarDemo from './PdfViewer.demo.toolbar.vue'
import toolbarCode from './PdfViewer.demo.toolbar.vue?raw'
import UsageDemo from './PdfViewer.demo.usage.vue'
import usageCode from './PdfViewer.demo.usage.vue?raw'
import ViewDemo from './PdfViewer.demo.view.vue'
import viewCode from './PdfViewer.demo.view.vue?raw'
import WorkspaceDemo from './PdfViewer.demo.workspace.vue'
import workspaceCode from './PdfViewer.demo.workspace.vue?raw'

const createDemo = (component: Component, code: string): CodeDemoConfig => {
  const demo = createVueDemo(component, code, { maxWidth: '100%' })

  return code.includes("'./pdf-engines'")
    ? {
        ...demo,
        code: [
          { fileName: 'Demo.vue', language: 'vue', code: code.trim() },
          { fileName: 'pdf-engines.ts', language: 'ts', code: enginesCode.trim() },
        ],
      }
    : demo
}

export const PdfViewerDemos = {
  playground,
  annotationApi: createDemo(AnnotationApiDemo, annotationApiCode),
  annotations: createDemo(AnnotationsDemo, annotationsCode),
  audit: createDemo(AuditDemo, auditCode),
  collaboration: createDemo(CollaborationDemo, collaborationCode),
  compare: createDemo(CompareDemo, compareCode),
  composition: createDemo(CompositionDemo, compositionCode),
  designer: createDemo(DesignerDemo, designerCode),
  digitalSignature: createDemo(DigitalSignatureDemo, digitalSignatureCode),
  drafts: createDemo(DraftsDemo, draftsCode),
  editing: createDemo(EditingDemo, editingCode),
  engineering: createDemo(EngineeringDemo, engineeringCode),
  finance: createDemo(FinanceDemo, financeCode),
  forms: createDemo(FormsDemo, formsCode),
  headless: createDemo(HeadlessDemo, headlessCode),
  healthcare: createDemo(HealthcareDemo, healthcareCode),
  legal: createDemo(LegalDemo, legalCode),
  organize: createDemo(OrganizeDemo, organizeCode),
  page: createDemo(PageDemo, pageCode),
  permissions: createDemo(PermissionsDemo, permissionsCode),
  redaction: createDemo(RedactionDemo, redactionCode),
  rtl: createDemo(RtlDemo, rtlCode),
  server: createDemo(ServerDemo, serverCode),
  signaturePad: createDemo(SignaturePadDemo, signaturePadCode),
  signatures: createDemo(SignaturesDemo, signaturesCode),
  styling: createDemo(StylingDemo, stylingCode),
  toolbar: createDemo(ToolbarDemo, toolbarCode),
  usage: createDemo(UsageDemo, usageCode),
  view: createDemo(ViewDemo, viewCode),
  workspace: createDemo(WorkspaceDemo, workspaceCode),
}
