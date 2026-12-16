import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import BodyMap, { muscleValues } from './BodyMap'
import { MUSCLES, MUSCLE_NAMES, primaryViewOf, viewsOf } from './bodyData'

const fillOf = (container: HTMLElement, code: string) =>
  container.querySelector(`g[data-muscle="${code}"] path`)?.getAttribute('fill')

describe('bodyData', () => {
  it('każdy mięsień z bazy ma geometrię w co najmniej jednym widoku', () => {
    const codes = new Set(MUSCLES.map((m) => m.code))
    for (const code of Object.keys(MUSCLE_NAMES)) expect(codes.has(code), code).toBe(true)
  })

  it('wybiera widok, w którym mięsień jest widoczny', () => {
    expect(primaryViewOf('chest')).toBe('front')
    expect(primaryViewOf('lats')).toBe('back')
    expect(viewsOf('calves').sort()).toEqual(['back', 'front'])
  })
})

describe('BodyMap', () => {
  it('podświetla mięsień główny i pomocniczy różnymi kolorami', () => {
    const { container } = render(
      <BodyMap values={muscleValues([{ muscleCode: 'chest', role: 'PRIMARY' }, { muscleCode: 'triceps', role: 'SECONDARY' }])} />,
    )
    expect(fillOf(container, 'chest')).toBe('var(--body-primary)')
    expect(fillOf(container, 'triceps')).toBe('var(--body-secondary)')
    expect(fillOf(container, 'abs')).toBe('var(--body-base)')
  })

  it('rysuje przód i tył, a mięśnie widoczne z obu stron występują dwa razy', () => {
    const { container } = render(<BodyMap values={{}} />)
    expect(container.querySelectorAll('svg')).toHaveLength(2)
    expect(container.querySelectorAll('g[data-muscle="calves"]')).toHaveLength(2)
    expect(container.querySelectorAll('g[data-muscle="chest"]')).toHaveLength(1)
  })

  it('wywołuje onSelect po kliknięciu w mięsień', () => {
    const onSelect = vi.fn()
    const { container } = render(<BodyMap values={{}} view="front" onSelect={onSelect} />)
    fireEvent.click(container.querySelector('g[data-muscle="chest"]')!)
    expect(onSelect).toHaveBeenCalledWith('chest')
  })

  it('w trybie heat skaluje nasycenie względem maksimum', () => {
    const { container } = render(<BodyMap values={{ chest: 10, biceps: 5 }} mode="heat" view="front" />)
    expect(fillOf(container, 'chest')).toContain('100%')
    expect(fillOf(container, 'biceps')).toContain('58%')
  })

  it('udostępnia nazwy mięśni jako podpowiedzi', () => {
    render(<BodyMap values={{}} view="front" />)
    expect(screen.getAllByText('Klatka piersiowa').length).toBeGreaterThan(0)
  })
})
