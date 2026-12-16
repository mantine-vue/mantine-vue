import { describe } from 'vitest'
import { createContextContainer, tests } from '@mantine-vue-tests/core'
import { AppShell } from '../AppShell'
import { AppShellMain } from './AppShellMain'

const TestContainer = createContextContainer(AppShellMain, AppShell, {})

const defaultProps = {}

describe('@mantine-vue/core/AppShellMain', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'AppShellMain',
    stylesApiSelectors: ['main'],
    selector: '.mantine-AppShell-main',
    stylesApiName: 'AppShell',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: AppShellMain,
    props: defaultProps,
    error: 'AppShell was not found in tree',
  })
})
