import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import BodyMap, { muscleValues } from './BodyMap'
import { MUSCLES, MUSCLE_NAMES, primaryViewOf, viewsOf } from './bodyData'

const fillOf = (container: HTMLElement, code: string) =>
  container.querySelector(`g[data-muscle="${code}"] path`)?.getAttribute('fill')

describe('bodyData', () => {
  it('every muscle in the database has geometry in at least one view', () => {
    const codes = new Set(MUSCLES.map((m) => m.code))
    for (const code of Object.keys(MUSCLE_NAMES)) expect(codes.has(code), code).toBe(true)
  })

  it('picks the view in which a muscle is visible', () => {
    expect(primaryViewOf('chest')).toBe('front')
    expect(primaryViewOf('lats')).toBe('back')
    expect(viewsOf('calves').sort()).toEqual(['back', 'front'])
  })
})

describe('BodyMap', () => {
  it('highlights primary and secondary muscles with different colors', () => {
    const { container } = render(
      <BodyMap values={muscleValues([{ muscleCode: 'chest', role: 'PRIMARY' }, { muscleCode: 'triceps', role: 'SECONDARY' }])} />,
    )
    expect(fillOf(container, 'chest')).toBe('var(--body-primary)')
    expect(fillOf(container, 'triceps')).toBe('var(--body-secondary)')
    expect(fillOf(container, 'abs')).toBe('var(--body-base)')
  })

  it('draws front and back, and muscles visible from both sides appear twice', () => {
    const { container } = render(<BodyMap values={{}} />)
    expect(container.querySelectorAll('svg')).toHaveLength(2)
    expect(container.querySelectorAll('g[data-muscle="calves"]')).toHaveLength(2)
    expect(container.querySelectorAll('g[data-muscle="chest"]')).toHaveLength(1)
  })

  it('calls onSelect when a muscle is clicked', () => {
    const onSelect = vi.fn()
    const { container } = render(<BodyMap values={{}} view="front" onSelect={onSelect} />)
    fireEvent.click(container.querySelector('g[data-muscle="chest"]')!)
    expect(onSelect).toHaveBeenCalledWith('chest')
  })

  it('scales saturation to the maximum in heat mode', () => {
    const { container } = render(<BodyMap values={{ chest: 10, biceps: 5 }} mode="heat" view="front" />)
    expect(fillOf(container, 'chest')).toContain('100%')
    expect(fillOf(container, 'biceps')).toContain('58%')
  })

  it('exposes muscle names as tooltips', () => {
    render(<BodyMap values={{}} view="front" />)
    expect(screen.getAllByText('Chest').length).toBeGreaterThan(0)
  })
})
