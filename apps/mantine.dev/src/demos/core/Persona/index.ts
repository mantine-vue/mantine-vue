import { createVueDemo } from '@/demo'
import { usage } from './Persona.demo.usage'
import { stylesApi } from './Persona.demo.stylesApi'
import InitialsDemo from './Persona.demo.initials.vue'
import initialsCode from './Persona.demo.initials.vue?raw'
import PresenceDemo from './Persona.demo.presence.vue'
import presenceCode from './Persona.demo.presence.vue?raw'
import PresenceOnlyDemo from './Persona.demo.presenceOnly.vue'
import presenceOnlyCode from './Persona.demo.presenceOnly.vue?raw'
import RadiusDemo from './Persona.demo.radius.vue'
import radiusCode from './Persona.demo.radius.vue?raw'
import CompoundDemo from './Persona.demo.compound.vue'
import compoundCode from './Persona.demo.compound.vue?raw'
import PeopleDemo from './Persona.demo.people.vue'
import peopleCode from './Persona.demo.people.vue?raw'

export const PersonaDemos = {
  usage,
  stylesApi,
  initials: createVueDemo(InitialsDemo, initialsCode, { centered: true, maxWidth: 320 }),
  presence: createVueDemo(PresenceDemo, presenceCode, { maxWidth: 460 }),
  presenceOnly: createVueDemo(PresenceOnlyDemo, presenceOnlyCode, {
    centered: true,
    maxWidth: 320,
  }),
  radius: createVueDemo(RadiusDemo, radiusCode, { centered: true, maxWidth: 320 }),
  compound: createVueDemo(CompoundDemo, compoundCode, { centered: true, maxWidth: 320 }),
  people: createVueDemo(PeopleDemo, peopleCode, { centered: true, maxWidth: 360 }),
}
