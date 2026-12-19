import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Avatar } from '../Avatar'
import { Tooltip } from '../Tooltip'
import { Persona } from './index'
import { PersonaAvatar } from './PersonaAvatar/PersonaAvatar'
import { PersonaPresence } from './PersonaPresence/PersonaPresence'
import { PersonaText } from './PersonaText/PersonaText'

const defaultProps = {
  name: 'John Doe',
  secondaryText: 'Software engineer',
  tertiaryText: 'Remote',
  quaternaryText: 'PST',
  presence: 'available',
}

/** Text read by assistive technologies in DOM order: text outside `aria-hidden` subtrees and image `alt`s */
function accessibleText(element: Element): string {
  const parts: string[] = []
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim()
      if (text) parts.push(text)
      return
    }
    if (!(node instanceof Element) || node.getAttribute('aria-hidden') === 'true') return
    if (node.tagName === 'IMG') {
      const alt = node.getAttribute('alt')
      if (alt) parts.push(alt)
      return
    }
    node.childNodes.forEach(walk)
  }
  walk(element)
  return parts.join(' ')
}

const persona = (props: Record<string, any> = {}, children?: () => any) =>
  h(Persona, props, children ? { default: children } : undefined)

const getByText = (container: Element, text: string) =>
  Array.from(container.querySelectorAll('*')).filter(
    (node) => node.children.length === 0 && node.textContent === text,
  )

describe('@mantine-vue/core/Persona', () => {
  tests.itSupportsSystemProps({
    component: Persona,
    props: defaultProps,
    polymorphic: true,
    size: false,
    displayName: 'Persona',
    stylesApiSelectors: ['root', 'avatarWrapper', 'avatar', 'presence', 'body', 'text'],
  })

  describe('layout and reading order', () => {
    it('sets data-text-position and data-text-alignment attributes on root', async () => {
      const { container, rerender } = render(() => persona({ name: 'John Doe' }))
      const root = () => container.querySelector('.mantine-Persona-root')!
      expect(root().getAttribute('data-text-position')).toBe('after')
      expect(root().getAttribute('data-text-alignment')).toBe('start')

      await rerender(() =>
        persona({ name: 'John Doe', textPosition: 'below', textAlignment: 'center' }),
      )
      expect(root().getAttribute('data-text-position')).toBe('below')
      expect(root().getAttribute('data-text-alignment')).toBe('center')
    })

    it('renders the text lines before the avatar so the name is read before the status', () => {
      const { container } = render(persona({ name: 'John Doe', presence: 'available' }))
      const root = container.querySelector('.mantine-Persona-root')!
      expect(root.firstElementChild!.classList.contains('mantine-Persona-body')).toBe(true)
      expect(root.lastElementChild!.classList.contains('mantine-Persona-avatarWrapper')).toBe(true)
    })

    it.each(['after', 'before', 'below'] as const)(
      'announces name, secondary text and status in order for textPosition="%s"',
      (textPosition) => {
        const { container } = render(
          persona({
            component: 'a',
            href: '#',
            name: 'Jane',
            secondaryText: 'Open profile',
            presence: 'available',
            textPosition,
          }),
        )
        expect(accessibleText(container.querySelector('a')!)).toBe('Jane Open profile Available')
      },
    )

    it('places the presence badge on the circle when the radius is at least half the avatar size', () => {
      const { container } = render(() => [
        persona({ name: 'John Doe', presence: 'available' }),
        persona({ name: 'John Doe', presence: 'available', radius: 'xl' }),
        persona({ name: 'John Doe', presence: 'available', size: 'xs', radius: 'lg' }),
        persona({ name: 'John Doe', presence: 'available', avatar: { radius: 'xl' } }),
        persona({ name: 'John Doe', presence: 'available', radius: 1000 }),
        persona({ name: 'John Doe', presence: 'available', radius: '50%' }),
        persona({ name: 'John Doe', presence: 'available', radius: '999px' }),
        persona({ name: 'John Doe', presence: 'available', radius: 'calc(1em + 2px)' }),
      ])
      container.querySelectorAll('.mantine-Persona-root').forEach((root) => {
        expect(root.getAttribute('style') ?? '').not.toContain('--persona-presence-offset')
      })
    })

    it('places the presence badge on the corner when the radius is less than half the avatar size', () => {
      const { container } = render(() => [
        persona({ name: 'John Doe', presence: 'available', radius: 'md' }),
        persona({ name: 'John Doe', presence: 'available', size: 'xl', radius: 'xl' }),
        persona({ name: 'John Doe', presence: 'available', avatar: { radius: 0 } }),
        persona({
          name: 'John Doe',
          presence: 'available',
          avatar: { radius: 'md' },
          radius: 'xl',
        }),
        persona({ name: 'John Doe', presence: 'available', radius: '10px' }),
      ])
      container.querySelectorAll('.mantine-Persona-root').forEach((root) => {
        expect((root as HTMLElement).style.getPropertyValue('--persona-presence-offset')).toBe(
          '0px',
        )
      })
    })

    it('compares radius and avatar size independently of theme.scale', () => {
      const { container } = render(
        () => [
          persona({ name: 'John Doe', presence: 'available', radius: 'xl' }),
          persona({ name: 'John Doe', presence: 'available', radius: 'md' }),
        ],
        { scale: 0.5 },
      )
      const [round, corner] = Array.from(container.querySelectorAll('.mantine-Persona-root'))
      expect(round.getAttribute('style') ?? '').not.toContain('--persona-presence-offset')
      expect((corner as HTMLElement).style.getPropertyValue('--persona-presence-offset')).toBe(
        '0px',
      )
    })
  })

  describe('text lines', () => {
    it('renders the text lines from shorthand props with levels', () => {
      const { container } = render(persona(defaultProps))
      const lines = Array.from(container.querySelectorAll('.mantine-Persona-text'))
      expect(lines.map((line) => line.textContent)).toEqual([
        'John Doe',
        'Software engineer',
        'Remote',
        'PST',
      ])
      expect(lines.map((line) => line.getAttribute('data-level'))).toEqual(['1', '2', '3', '4'])
    })

    it('does not render empty or false text lines', () => {
      const { container } = render(
        persona({ name: 'John Doe', secondaryText: '', tertiaryText: false, quaternaryText: null }),
      )
      expect(container.querySelectorAll('.mantine-Persona-text')).toHaveLength(1)
    })

    it('treats an empty or whitespace-only name as unset', () => {
      const { container } = render(persona({ name: '   ', secondaryText: 'Guest' }))
      expect(container.querySelectorAll('.mantine-Persona-text')).toHaveLength(1)
      expect(container.querySelector('.mantine-Persona-text')!.getAttribute('data-level')).toBe('2')
      expect(container.querySelector('.mantine-Avatar-placeholder')!.textContent).not.toContain('J')
    })

    it('sets title on text lines with string content', () => {
      const { container } = render(
        persona({ name: 'John Doe', secondaryText: h('span', 'Node content') }),
      )
      const lines = container.querySelectorAll('.mantine-Persona-text')
      expect(lines[0].getAttribute('title')).toBe('John Doe')
      expect(lines[1].hasAttribute('title')).toBe(false)
      expect(lines[1].querySelector('span')!.textContent).toBe('Node content')
    })
  })

  describe('presence and status text', () => {
    it('renders the presence status as visually hidden text and hides the badge', () => {
      const { container } = render(persona({ name: 'John Doe', presence: 'do-not-disturb' }))
      expect(container.querySelector('.mantine-VisuallyHidden-root')!.textContent).toBe(
        'Do not disturb',
      )
      expect(
        container.querySelector('.mantine-Persona-presence')!.getAttribute('aria-hidden'),
      ).toBe('true')
    })

    it('renders the out-of-office status text', () => {
      const { container } = render(
        persona({ name: 'John Doe', presence: { status: 'busy', outOfOffice: true } }),
      )
      expect(getByText(container, 'Busy, out of office')).toHaveLength(1)
    })

    it('renders exactly one status text with compound children', () => {
      const { container } = render(
        persona({}, () => [
          h(Persona.Avatar, { name: 'Max' }),
          h(Persona.Presence, { presence: 'away' }),
          h(Persona.Text, null, () => 'Max'),
        ]),
      )
      expect(getByText(container, 'Away')).toHaveLength(1)
    })

    it('renders the status text for a presence set by theme default props', () => {
      const { container } = render(
        persona({}, () => [
          h(Persona.Avatar, { name: 'Jane Doe' }),
          h(Persona.Presence),
          h(Persona.Text, null, () => 'Jane Doe'),
        ]),
        { components: { PersonaPresence: { defaultProps: { presence: 'available' } } } },
      )
      expect(getByText(container, 'Available')).toHaveLength(1)
    })

    it('sets data-status, data-variant and data-processing on the badge', () => {
      const { container } = render(() => [
        persona({ name: 'John Doe', presence: 'offline' }),
        persona({ name: 'John Doe', presence: { status: 'available', processing: true } }),
      ])
      const [offline, processing] = Array.from(
        container.querySelectorAll('.mantine-Persona-presence'),
      )
      expect(offline.getAttribute('data-status')).toBe('offline')
      expect(offline.getAttribute('data-variant')).toBe('outline')
      expect(processing.hasAttribute('data-processing')).toBe(true)
    })

    it('lets vars override the presence color', () => {
      const { container } = render(
        persona({
          name: 'Jane',
          presence: 'busy',
          vars: () => ({ root: {}, presence: { '--persona-presence-color': 'blue' } }),
        }),
      )
      const badge = container.querySelector('.mantine-Persona-presence') as HTMLElement
      expect(badge.getAttribute('data-status')).toBe('busy')
      expect(badge.style.getPropertyValue('--persona-presence-color')).toBe('blue')
    })

    it('does not render the presence badge when presence is not set or "none"', () => {
      const { container } = render(() => [
        persona({ name: 'John Doe' }),
        persona({ name: 'John Doe', presence: 'none' }),
      ])
      expect(container.querySelector('.mantine-Persona-presence')).toBeNull()
      expect(container.querySelector('.mantine-VisuallyHidden-root')).toBeNull()
    })

    it('renders only the presence badge inline when presenceOnly is set', () => {
      const { container } = render(
        persona({ name: 'John Doe', presence: 'available', presenceOnly: true }),
      )
      expect(container.querySelector('.mantine-Persona-avatarWrapper')).toBeNull()
      expect(container.querySelector('.mantine-Persona-presence')).not.toBeNull()
      expect(
        container.querySelector('.mantine-Persona-root')!.hasAttribute('data-presence-only'),
      ).toBe(true)
    })

    it('announces the status after the text lines in presenceOnly mode', () => {
      const { container } = render(() => [
        persona({
          component: 'a',
          href: '#',
          name: 'API',
          secondaryText: 'Operational',
          presence: 'available',
          presenceOnly: true,
        }),
        persona({ component: 'a', href: '#', presence: 'busy', presenceOnly: true }),
      ])
      const [first, second] = Array.from(container.querySelectorAll('a'))
      expect(accessibleText(first)).toBe('API Operational Available')
      expect(accessibleText(second)).toBe('Busy')
    })
  })

  describe('labels', () => {
    it('supports custom presence labels on Persona', () => {
      const { container } = render(
        persona({
          name: 'John Doe',
          presence: { status: 'away', outOfOffice: true },
          labels: { away: 'Abwesend', outOfOffice: 'nicht im Büro' },
        }),
      )
      expect(getByText(container, 'Abwesend, nicht im Büro')).toHaveLength(1)
    })

    it('lets Persona.Presence labels win over Persona labels', () => {
      const { container } = render(
        persona({ labels: { available: 'Root label', away: 'Abwesend' } }, () => [
          h(Persona.Avatar, { name: 'Jane Doe' }),
          h(Persona.Presence, { presence: 'available', labels: { available: 'Verfügbar' } }),
          h(Persona.Text, null, () => 'Jane Doe'),
        ]),
      )
      expect(getByText(container, 'Verfügbar')).toHaveLength(1)
      expect(getByText(container, 'Root label')).toHaveLength(0)
    })

    it('uses Persona labels for compound Persona.Presence without own labels', () => {
      const { container } = render(
        persona({ labels: { away: 'Abwesend' } }, () => [
          h(Persona.Avatar, { name: 'Jane Doe' }),
          h(Persona.Presence, { presence: 'away' }),
          h(Persona.Text, null, () => 'Jane Doe'),
        ]),
      )
      expect(getByText(container, 'Abwesend')).toHaveLength(1)
    })

    it('uses Persona labels over PersonaPresence theme default labels', () => {
      const { container } = render(
        persona({ name: 'Jane Doe', presence: 'available', labels: { available: 'Instance' } }),
        {
          components: {
            PersonaPresence: { defaultProps: { labels: { available: 'ThemePresence' } } },
          },
        },
      )
      expect(getByText(container, 'Instance')).toHaveLength(1)
      expect(getByText(container, 'ThemePresence')).toHaveLength(0)
    })

    it('handles empty status and outOfOffice labels', () => {
      const { container } = render(() => [
        persona({
          name: 'Jane',
          presence: { status: 'available', outOfOffice: true },
          labels: { available: '' },
        }),
        persona({
          name: 'Jane',
          presence: { status: 'available', outOfOffice: true },
          labels: { outOfOffice: '' },
        }),
      ])
      const hidden = container.querySelectorAll('.mantine-VisuallyHidden-root')
      expect(hidden[0].textContent).toBe('out of office')
      expect(hidden[1].textContent).toBe('Available')
    })

    it('does not render the status text for an empty-string label', () => {
      const { container } = render(
        persona({
          name: 'Jane',
          tertiaryText: 'Available',
          presence: 'available',
          labels: { available: '' },
        }),
      )
      expect(getByText(container, 'Available')).toHaveLength(1)
      expect(container.querySelector('.mantine-VisuallyHidden-root')).toBeNull()
    })
  })

  describe('avatar', () => {
    it('renders initials from name', () => {
      const { container } = render(persona({ name: 'John Doe' }))
      expect(container.querySelector('.mantine-Avatar-placeholder')!.textContent).toBe('JD')
    })

    it('sets empty alt on image avatars by default', () => {
      const { container } = render(persona({ name: 'John Doe', avatar: { src: 'x.png' } }))
      expect(container.querySelector('img')!.getAttribute('alt')).toBe('')
      expect(container.querySelector('.mantine-Persona-avatar')!.getAttribute('aria-hidden')).toBe(
        'true',
      )
    })

    it('keeps a custom alt on image avatars', () => {
      const { container } = render(
        persona({}, () => h(Persona.Avatar, { src: 'x.png', alt: 'John Doe' })),
      )
      expect(container.querySelector('img')!.getAttribute('alt')).toBe('John Doe')
      expect(container.querySelector('.mantine-Persona-avatar')!.hasAttribute('aria-hidden')).toBe(
        false,
      )
    })

    it.each([
      ['empty string', ''],
      ['false', false],
      ['null', null],
    ])('renders the default avatar for a %s avatar value', (_, value) => {
      const { container } = render(
        persona({ name: 'John Doe', avatar: value, presence: 'available' }),
      )
      const wrapper = container.querySelector('.mantine-Persona-avatarWrapper')!
      expect(wrapper.querySelector('.mantine-Persona-avatar')!.textContent).toBe('JD')
      expect(wrapper.querySelector('.mantine-Persona-presence')).not.toBeNull()
    })

    it('renders a custom avatar node from the avatar prop and slot', () => {
      const { container } = render(() => [
        persona({ name: 'John Doe', avatar: h('div', { 'data-testid': 'prop-avatar' }) }),
        h(
          Persona,
          { name: 'John Doe' },
          { avatar: () => h('div', { 'data-testid': 'slot-avatar' }) },
        ),
        persona({ name: 'John Doe', avatar: 'JD' }),
      ])
      expect(container.querySelector('[data-testid="prop-avatar"]')).not.toBeNull()
      expect(container.querySelector('[data-testid="slot-avatar"]')).not.toBeNull()
      expect(getByText(container, 'JD')).toHaveLength(1)
    })

    it('keeps an aria-hidden custom avatar node out of the accessible name', () => {
      const { container } = render(
        persona({
          component: 'a',
          href: '#',
          name: 'Jane Doe',
          avatar: h(Avatar, { 'aria-hidden': 'true' }, () => 'JD'),
        }),
      )
      expect(accessibleText(container.querySelector('a')!)).toBe('Jane Doe')
    })

    it('renders an avatar from avatar props object', () => {
      const { container } = render(
        persona({ name: 'John Doe', avatar: { src: 'test.png', alt: 'John Doe' } }),
      )
      expect(container.querySelector('img')!.getAttribute('src')).toBe('test.png')
    })

    it('applies Persona classNames.avatar to the avatar root', () => {
      const { container } = render(persona({ name: 'John Doe', classNames: { avatar: 'x' } }))
      expect(container.querySelector('.mantine-Avatar-root')!.classList.contains('x')).toBe(true)
    })

    it('passes Persona.Avatar classNames to the inner Avatar selectors', () => {
      const { container } = render(
        persona({ name: 'John Doe' }, () =>
          h(Persona.Avatar, { classNames: { placeholder: 'y' } }),
        ),
      )
      expect(container.querySelector('.mantine-Avatar-placeholder')!.classList.contains('y')).toBe(
        true,
      )
    })

    it('does not pass the initials color to the avatar when there is no name', () => {
      const { container } = render(
        persona({}, () => [
          h(Persona.Avatar, null, () => 'JD'),
          h(Persona.Text, null, () => 'Only avatar content'),
        ]),
      )
      const avatar = container.querySelector('.mantine-Persona-avatar')!
      expect(avatar.getAttribute('style') ?? '').not.toContain('initials')
      expect(getByText(container, 'JD')).toHaveLength(1)
    })
  })

  describe('compound components', () => {
    it('exposes compound components as static properties', () => {
      expect(Persona.Avatar).toBe(PersonaAvatar)
      expect(Persona.Presence).toBe(PersonaPresence)
      expect(Persona.Text).toBe(PersonaText)
    })

    it('renders custom children instead of the shorthand composition', () => {
      const { container } = render(
        persona({ name: 'Ignored name' }, () => h(Persona.Text, null, () => 'Custom content')),
      )
      expect(getByText(container, 'Custom content')).toHaveLength(1)
      expect(getByText(container, 'Ignored name')).toHaveLength(0)
      expect(container.querySelector('.mantine-Persona-avatarWrapper')).toBeNull()
    })

    it('distributes compound Avatar and Presence into the avatar wrapper', () => {
      const { container } = render(
        persona({}, () => [
          h(Persona.Avatar, { src: 'test.png' }),
          h(Persona.Presence, { presence: 'available' }),
          h(Persona.Text, { level: 1 }, () => 'Jane Doe'),
        ]),
      )
      const wrapper = container.querySelector('.mantine-Persona-avatarWrapper')!
      const body = container.querySelector('.mantine-Persona-body')!
      expect(wrapper.querySelector('.mantine-Persona-avatar')).not.toBeNull()
      expect(wrapper.querySelector('.mantine-Persona-presence')).not.toBeNull()
      expect(body.querySelector('.mantine-Persona-text')).not.toBeNull()
      expect(body.querySelector('.mantine-Persona-presence')).toBeNull()
    })

    it('announces the compound status after the text lines', () => {
      const { container } = render(
        persona({ component: 'a', href: '#' }, () => [
          h(Persona.Avatar, { name: 'Jane Doe' }),
          h(Persona.Presence, { presence: 'busy', labels: { busy: 'Occupé' } }),
          h(Persona.Text, null, () => 'Jane Doe'),
        ]),
      )
      expect(accessibleText(container.querySelector('a')!)).toBe('Jane Doe Occupé')
    })

    it('renders the presence status text when there are no text lines', () => {
      const { container } = render(
        persona({}, () => [
          h(Persona.Avatar, { name: 'Jane Doe' }),
          h(Persona.Presence, { presence: 'away' }),
        ]),
      )
      expect(container.querySelector('.mantine-Persona-body')).toBeNull()
      expect(getByText(container, 'Away')).toHaveLength(1)
    })

    it('places a Persona.Presence wrapped in a Tooltip on the avatar and keeps its status text', () => {
      const { container } = render(
        persona({ component: 'a', href: '#' }, () => [
          h(Persona.Avatar, { name: 'Jane Doe' }),
          h(Tooltip, { label: 'Busy' }, () => h(Persona.Presence, { presence: 'busy' })),
          h(Persona.Text, null, () => 'Jane Doe'),
        ]),
      )
      expect(accessibleText(container.querySelector('a')!)).toBe('Jane Doe Busy')
      expect(
        container.querySelector('.mantine-Persona-avatarWrapper .mantine-Persona-presence'),
      ).not.toBeNull()
    })

    it('keeps a Persona.Presence wrapped in Persona.Text or a host element in the text block', () => {
      const { container } = render(
        persona({}, () => [
          h(Persona.Avatar, { name: 'Jane Doe' }),
          h(Persona.Presence, { presence: 'available' }),
          h(Persona.Text, { level: 1 }, () => 'Jane Doe'),
          h(Persona.Text, { level: 2 }, () => h(Persona.Presence, { presence: 'busy' })),
          h('div', { 'data-testid': 'host' }, [h(Persona.Presence, { presence: 'away' })]),
        ]),
      )
      const wrapperBadges = container.querySelectorAll(
        '.mantine-Persona-avatarWrapper .mantine-Persona-presence',
      )
      expect(wrapperBadges).toHaveLength(1)
      expect(wrapperBadges[0].getAttribute('data-status')).toBe('available')

      const line = container.querySelector(
        '.mantine-Persona-body .mantine-Persona-text[data-level="2"]',
      )!
      const inlineBadge = line.querySelector('.mantine-Persona-presence')!
      expect(inlineBadge.getAttribute('data-status')).toBe('busy')
      expect(inlineBadge.getAttribute('aria-hidden')).toBe('true')
      expect(line.textContent).toContain('Busy')
      expect(
        container.querySelector(
          '.mantine-Persona-body [data-testid="host"] .mantine-Persona-presence',
        ),
      ).not.toBeNull()
    })

    it('ignores shorthand avatar and presence props when custom children are used', () => {
      const { container } = render(
        persona({ avatar: { src: 'test.png' }, presence: 'available' }, () =>
          h(Persona.Text, null, () => 'Custom'),
        ),
      )
      expect(container.querySelector('.mantine-Persona-avatarWrapper')).toBeNull()
      expect(container.querySelector('.mantine-Persona-presence')).toBeNull()
      expect(container.querySelector('img')).toBeNull()
    })

    it('does not render a compound presence badge or an empty wrapper for status "none"', () => {
      const { container } = render(() => [
        persona({}, () => [
          h(Persona.Avatar, { src: 'test.png' }),
          h(Persona.Presence, { presence: 'none' }),
          h(Persona.Text, null, () => 'Jane Doe'),
        ]),
        persona({}, () => [
          h(Persona.Presence, { presence: 'none' }),
          h(Persona.Text, null, () => 'Jane Doe'),
        ]),
      ])
      expect(container.querySelector('.mantine-Persona-presence')).toBeNull()
      expect(container.querySelectorAll('.mantine-Persona-avatarWrapper')).toHaveLength(1)
    })
  })

  describe('polymorphic', () => {
    it('renders as a link', () => {
      const { container } = render(
        persona({ component: 'a', href: 'https://mantine.dev', name: 'John Doe' }),
      )
      expect(container.querySelector('a')!.getAttribute('href')).toBe('https://mantine.dev')
    })

    it('sets type="button" when rendered as a button', () => {
      const { container } = render(persona({ component: 'button', name: 'John Doe' }))
      expect(container.querySelector('button')!.getAttribute('type')).toBe('button')
    })
  })
})
