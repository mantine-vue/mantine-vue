import type { MantineRadius, MantineSize } from '../../core'
import { createSafeContext } from '../../core'
import type { PersonaPresenceLabels } from './resolve-presence'

export interface PersonaContextValue {
  getStyles: (
    selector: string,
    options?: { className?: any; style?: any; classNames?: any; styles?: any },
  ) => any
  readonly size: MantineSize | (string & {}) | undefined
  readonly radius: MantineRadius | undefined
  readonly name: string | undefined
  readonly unstyled: boolean | undefined
  readonly labels: PersonaPresenceLabels | undefined
}

export const [providePersonaContext, usePersonaContext] = createSafeContext<PersonaContextValue>(
  'Persona component was not found in tree',
)
