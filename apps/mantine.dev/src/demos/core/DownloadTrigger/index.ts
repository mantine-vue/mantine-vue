import { createVueDemo } from '@/demo'
import UsageDemo from './DownloadTrigger.demo.usage.vue'
import usageCode from './DownloadTrigger.demo.usage.vue?raw'
import AsyncDemo from './DownloadTrigger.demo.async.vue'
import asyncCode from './DownloadTrigger.demo.async.vue?raw'
import ErrorDemo from './DownloadTrigger.demo.error.vue'
import errorCode from './DownloadTrigger.demo.error.vue?raw'
import CustomTriggerDemo from './DownloadTrigger.demo.customTrigger.vue'
import customTriggerCode from './DownloadTrigger.demo.customTrigger.vue?raw'

export const DownloadTriggerDemos = {
  usage: createVueDemo(UsageDemo, usageCode, { centered: true }),
  async: createVueDemo(AsyncDemo, asyncCode, { centered: true }),
  error: createVueDemo(ErrorDemo, errorCode, { centered: true }),
  customTrigger: createVueDemo(CustomTriggerDemo, customTriggerCode, { centered: true }),
}
