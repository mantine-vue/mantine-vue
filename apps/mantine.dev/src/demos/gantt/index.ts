import { createVueDemo } from '@/demo'
import type { CodeDemoConfig } from '@/demo'
import type { Component } from 'vue'
import dataCode from './data.ts?raw'
import { playground } from './Gantt.demo.playground'
import ActionsDemo from './Gantt.demo.actions.vue'
import actionsCode from './Gantt.demo.actions.vue?raw'
import AuditDemo from './Gantt.demo.audit.vue'
import auditCode from './Gantt.demo.audit.vue?raw'
import BarsDemo from './Gantt.demo.bars.vue'
import barsCode from './Gantt.demo.bars.vue?raw'
import BaselinesDemo from './Gantt.demo.baselines.vue'
import baselinesCode from './Gantt.demo.baselines.vue?raw'
import CalendarsDemo from './Gantt.demo.calendars.vue'
import calendarsCode from './Gantt.demo.calendars.vue?raw'
import ColumnsDemo from './Gantt.demo.columns.vue'
import columnsCode from './Gantt.demo.columns.vue?raw'
import CompactDemo from './Gantt.demo.compact.vue'
import compactCode from './Gantt.demo.compact.vue?raw'
import CompositionDemo from './Gantt.demo.composition.vue'
import compositionCode from './Gantt.demo.composition.vue?raw'
import ConstructionDemo from './Gantt.demo.construction.vue'
import constructionCode from './Gantt.demo.construction.vue?raw'
import ControllerDemo from './Gantt.demo.controller.vue'
import controllerCode from './Gantt.demo.controller.vue?raw'
import CostsDemo from './Gantt.demo.costs.vue'
import costsCode from './Gantt.demo.costs.vue?raw'
import CriticalPathDemo from './Gantt.demo.criticalPath.vue'
import criticalPathCode from './Gantt.demo.criticalPath.vue?raw'
import DatesDemo from './Gantt.demo.dates.vue'
import datesCode from './Gantt.demo.dates.vue?raw'
import DrawingDemo from './Gantt.demo.drawing.vue'
import drawingCode from './Gantt.demo.drawing.vue?raw'
import EditorDemo from './Gantt.demo.editor.vue'
import editorCode from './Gantt.demo.editor.vue?raw'
import ErpDemo from './Gantt.demo.erp.vue'
import erpCode from './Gantt.demo.erp.vue?raw'
import ExportDemo from './Gantt.demo.export.vue'
import exportCode from './Gantt.demo.export.vue?raw'
import FullscreenDemo from './Gantt.demo.fullscreen.vue'
import fullscreenCode from './Gantt.demo.fullscreen.vue?raw'
import HeadlessDemo from './Gantt.demo.headless.vue'
import headlessCode from './Gantt.demo.headless.vue?raw'
import InterceptDemo from './Gantt.demo.intercept.vue'
import interceptCode from './Gantt.demo.intercept.vue?raw'
import LargeDemo from './Gantt.demo.large.vue'
import largeCode from './Gantt.demo.large.vue?raw'
import PermissionsDemo from './Gantt.demo.permissions.vue'
import permissionsCode from './Gantt.demo.permissions.vue?raw'
import PlanningDemo from './Gantt.demo.planning.vue'
import planningCode from './Gantt.demo.planning.vue?raw'
import PortfolioDemo from './Gantt.demo.portfolio.vue'
import portfolioCode from './Gantt.demo.portfolio.vue?raw'
import RealtimeDemo from './Gantt.demo.realtime.vue'
import realtimeCode from './Gantt.demo.realtime.vue?raw'
import RemoteDemo from './Gantt.demo.remote.vue'
import remoteCode from './Gantt.demo.remote.vue?raw'
import ResourcesDemo from './Gantt.demo.resources.vue'
import resourcesCode from './Gantt.demo.resources.vue?raw'
import RtlDemo from './Gantt.demo.rtl.vue'
import rtlCode from './Gantt.demo.rtl.vue?raw'
import RulesDemo from './Gantt.demo.rules.vue'
import rulesCode from './Gantt.demo.rules.vue?raw'
import ScenariosDemo from './Gantt.demo.scenarios.vue'
import scenariosCode from './Gantt.demo.scenarios.vue?raw'
import SchedulingDemo from './Gantt.demo.scheduling.vue'
import schedulingCode from './Gantt.demo.scheduling.vue?raw'
import SoftwareDemo from './Gantt.demo.software.vue'
import softwareCode from './Gantt.demo.software.vue?raw'
import StylingDemo from './Gantt.demo.styling.vue'
import stylingCode from './Gantt.demo.styling.vue?raw'
import TaskTypesDemo from './Gantt.demo.taskTypes.vue'
import taskTypesCode from './Gantt.demo.taskTypes.vue?raw'
import TimelineDemo from './Gantt.demo.timeline.vue'
import timelineCode from './Gantt.demo.timeline.vue?raw'
import UsageDemo from './Gantt.demo.usage.vue'
import usageCode from './Gantt.demo.usage.vue?raw'
import ViewsDemo from './Gantt.demo.views.vue'
import viewsCode from './Gantt.demo.views.vue?raw'
import ZoomDemo from './Gantt.demo.zoom.vue'
import zoomCode from './Gantt.demo.zoom.vue?raw'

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

export const GanttDemos = {
  playground,
  actions: createDemo(ActionsDemo, actionsCode),
  audit: createDemo(AuditDemo, auditCode),
  bars: createDemo(BarsDemo, barsCode),
  baselines: createDemo(BaselinesDemo, baselinesCode),
  calendars: createDemo(CalendarsDemo, calendarsCode),
  columns: createDemo(ColumnsDemo, columnsCode),
  compact: createDemo(CompactDemo, compactCode),
  composition: createDemo(CompositionDemo, compositionCode),
  construction: createDemo(ConstructionDemo, constructionCode),
  controller: createDemo(ControllerDemo, controllerCode),
  costs: createDemo(CostsDemo, costsCode),
  criticalPath: createDemo(CriticalPathDemo, criticalPathCode),
  dates: createDemo(DatesDemo, datesCode),
  drawing: createDemo(DrawingDemo, drawingCode),
  editor: createDemo(EditorDemo, editorCode),
  erp: createDemo(ErpDemo, erpCode),
  export: createDemo(ExportDemo, exportCode),
  fullscreen: createDemo(FullscreenDemo, fullscreenCode),
  headless: createDemo(HeadlessDemo, headlessCode),
  intercept: createDemo(InterceptDemo, interceptCode),
  large: createDemo(LargeDemo, largeCode),
  permissions: createDemo(PermissionsDemo, permissionsCode),
  planning: createDemo(PlanningDemo, planningCode),
  portfolio: createDemo(PortfolioDemo, portfolioCode),
  realtime: createDemo(RealtimeDemo, realtimeCode),
  remote: createDemo(RemoteDemo, remoteCode),
  resources: createDemo(ResourcesDemo, resourcesCode),
  rtl: createDemo(RtlDemo, rtlCode),
  rules: createDemo(RulesDemo, rulesCode),
  scenarios: createDemo(ScenariosDemo, scenariosCode),
  scheduling: createDemo(SchedulingDemo, schedulingCode),
  software: createDemo(SoftwareDemo, softwareCode),
  styling: createDemo(StylingDemo, stylingCode),
  taskTypes: createDemo(TaskTypesDemo, taskTypesCode),
  timeline: createDemo(TimelineDemo, timelineCode),
  usage: createDemo(UsageDemo, usageCode),
  views: createDemo(ViewsDemo, viewsCode),
  zoom: createDemo(ZoomDemo, zoomCode),
}
