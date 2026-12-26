import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { WhatsAppMessage, WhatsAppMessageList } from '../index'
import { createTextMessage } from './test-utils'

describe('@mantine-vue/whatsapp-inbox conditional slots', () => {
  tests.itSupportsConditionalSlots(
    {
      component: WhatsAppMessageList,
      props: { messages: [createTextMessage()] },
      slots: ['message', 'messageContent', 'messageFooter'],
    },
    'WhatsAppMessageList',
  )
  tests.itSupportsConditionalSlots(
    {
      component: WhatsAppMessage,
      props: { message: createTextMessage() },
      slots: ['messageContent', 'messageFooter'],
    },
    'WhatsAppMessage',
  )
})
