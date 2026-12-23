import { createVueDemo } from '@/demo'
import type { CodeDemoConfig } from '@/demo'
import type { Component } from 'vue'
import dataCode from './data.ts?raw'
import { playground } from './Kanban.demo.playground'
import ActionsDemo from './Kanban.demo.actions.vue'
import actionsCode from './Kanban.demo.actions.vue?raw'
import CardSlotDemo from './Kanban.demo.cardSlot.vue'
import cardSlotCode from './Kanban.demo.cardSlot.vue?raw'
import CardsDemo from './Kanban.demo.cards.vue'
import cardsCode from './Kanban.demo.cards.vue?raw'
import CompactDemo from './Kanban.demo.compact.vue'
import compactCode from './Kanban.demo.compact.vue?raw'
import CompositionDemo from './Kanban.demo.composition.vue'
import compositionCode from './Kanban.demo.composition.vue?raw'
import ControllerDemo from './Kanban.demo.controller.vue'
import controllerCode from './Kanban.demo.controller.vue?raw'
import CrmDemo from './Kanban.demo.crm.vue'
import crmCode from './Kanban.demo.crm.vue?raw'
import EditorDemo from './Kanban.demo.editor.vue'
import editorCode from './Kanban.demo.editor.vue?raw'
import ErpDemo from './Kanban.demo.erp.vue'
import erpCode from './Kanban.demo.erp.vue?raw'
import ExternalDemo from './Kanban.demo.external.vue'
import externalCode from './Kanban.demo.external.vue?raw'
import HeadlessDemo from './Kanban.demo.headless.vue'
import headlessCode from './Kanban.demo.headless.vue?raw'
import InterceptDemo from './Kanban.demo.intercept.vue'
import interceptCode from './Kanban.demo.intercept.vue?raw'
import IssuesDemo from './Kanban.demo.issues.vue'
import issuesCode from './Kanban.demo.issues.vue?raw'
import LargeDemo from './Kanban.demo.large.vue'
import largeCode from './Kanban.demo.large.vue?raw'
import LimitsDemo from './Kanban.demo.limits.vue'
import limitsCode from './Kanban.demo.limits.vue?raw'
import MultiBoardDemo from './Kanban.demo.multiBoard.vue'
import multiBoardCode from './Kanban.demo.multiBoard.vue?raw'
import NestedColumnsDemo from './Kanban.demo.nestedColumns.vue'
import nestedColumnsCode from './Kanban.demo.nestedColumns.vue?raw'
import PermissionsDemo from './Kanban.demo.permissions.vue'
import permissionsCode from './Kanban.demo.permissions.vue?raw'
import ProjectDemo from './Kanban.demo.project.vue'
import projectCode from './Kanban.demo.project.vue?raw'
import RealtimeDemo from './Kanban.demo.realtime.vue'
import realtimeCode from './Kanban.demo.realtime.vue?raw'
import RemoteDemo from './Kanban.demo.remote.vue'
import remoteCode from './Kanban.demo.remote.vue?raw'
import RtlDemo from './Kanban.demo.rtl.vue'
import rtlCode from './Kanban.demo.rtl.vue?raw'
import StylingDemo from './Kanban.demo.styling.vue'
import stylingCode from './Kanban.demo.styling.vue?raw'
import SwimlanesDemo from './Kanban.demo.swimlanes.vue'
import swimlanesCode from './Kanban.demo.swimlanes.vue?raw'
import UsageDemo from './Kanban.demo.usage.vue'
import usageCode from './Kanban.demo.usage.vue?raw'
import ViewsDemo from './Kanban.demo.views.vue'
import viewsCode from './Kanban.demo.views.vue?raw'
import WorkflowDemo from './Kanban.demo.workflow.vue'
import workflowCode from './Kanban.demo.workflow.vue?raw'

const createDemo = (component: Component, code: string): CodeDemoConfig => {
  const demo = createVueDemo(component, code, { maxWidth: '100%' })

  return code.includes("from './data'")
    ? {
        ...demo,
        code: [
          { fileName: 'Demo.vue', language: 'vue', code: code.trim() },
          { fileName: 'data.ts', language: 'ts', code: dataCode.trim() },
        ],
      }
    : demo
}

export const KanbanDemos = {
  playground,
  actions: createDemo(ActionsDemo, actionsCode),
  cardSlot: createDemo(CardSlotDemo, cardSlotCode),
  cards: createDemo(CardsDemo, cardsCode),
  compact: createDemo(CompactDemo, compactCode),
  composition: createDemo(CompositionDemo, compositionCode),
  controller: createDemo(ControllerDemo, controllerCode),
  crm: createDemo(CrmDemo, crmCode),
  editor: createDemo(EditorDemo, editorCode),
  erp: createDemo(ErpDemo, erpCode),
  external: createDemo(ExternalDemo, externalCode),
  headless: createDemo(HeadlessDemo, headlessCode),
  intercept: createDemo(InterceptDemo, interceptCode),
  issues: createDemo(IssuesDemo, issuesCode),
  large: createDemo(LargeDemo, largeCode),
  limits: createDemo(LimitsDemo, limitsCode),
  multiBoard: createDemo(MultiBoardDemo, multiBoardCode),
  nestedColumns: createDemo(NestedColumnsDemo, nestedColumnsCode),
  permissions: createDemo(PermissionsDemo, permissionsCode),
  project: createDemo(ProjectDemo, projectCode),
  realtime: createDemo(RealtimeDemo, realtimeCode),
  remote: createDemo(RemoteDemo, remoteCode),
  rtl: createDemo(RtlDemo, rtlCode),
  styling: createDemo(StylingDemo, stylingCode),
  swimlanes: createDemo(SwimlanesDemo, swimlanesCode),
  usage: createDemo(UsageDemo, usageCode),
  views: createDemo(ViewsDemo, viewsCode),
  workflow: createDemo(WorkflowDemo, workflowCode),
}
