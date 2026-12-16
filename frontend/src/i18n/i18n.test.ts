import { afterEach, describe, expect, it } from 'vitest'
import { getLang, lazyLabels, setLang, t } from './index'
import { pl } from './pl'

afterEach(() => setLang('en'))

describe('i18n', () => {
  it('defaults to English and returns the source text', () => {
    expect(getLang()).toBe('en')
    expect(t('Save')).toBe('Save')
  })

  it('translates to Polish and falls back to English for unknown keys', () => {
    setLang('pl')
    expect(t('Save')).toBe('Zapisz')
    expect(t('Some text that has no translation')).toBe('Some text that has no translation')
  })

  it('interpolates variables and leaves unknown placeholders intact', () => {
    expect(t('Hi, {name}!', { name: 'Ola' })).toBe('Hi, Ola!')
    expect(t('Hi, {name}!', {})).toBe('Hi, {name}!')
    setLang('pl')
    expect(t('Hi, {name}!', { name: 'Ola' })).toBe('Cześć, Ola!')
  })

  it('picks English plural forms', () => {
    expect(t('{count} set|{count} sets', { count: 1 })).toBe('1 set')
    expect(t('{count} set|{count} sets', { count: 3 })).toBe('3 sets')
    expect(t('{count} set|{count} sets', { count: 0 })).toBe('0 sets')
  })

  it('picks Polish plural forms (one / few / many)', () => {
    setLang('pl')
    const form = (n: number) => t('{count} set|{count} sets', { count: n })
    expect(form(1)).toBe('1 seria')
    expect(form(2)).toBe('2 serie')
    expect(form(4)).toBe('4 serie')
    expect(form(5)).toBe('5 serii')
    expect(form(12)).toBe('12 serii')
    expect(form(22)).toBe('22 serie')
    expect(form(25)).toBe('25 serii')
  })

  it('resolves lazy labels in the active language', () => {
    const labels = lazyLabels({ A: 'Barbell' })
    expect(labels.A).toBe('Barbell')
    setLang('pl')
    expect(labels.A).toBe('Sztanga')
  })

  it('keeps placeholders and plural forms consistent between English and Polish', () => {
    const vars = (s: string) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(',')
    for (const [en, pol] of Object.entries(pl)) {
      expect(vars(pol), `placeholders of "${en}"`).toBe(vars(en))
      if (en.includes('|')) expect(pol.split('|').length, `plural forms of "${en}"`).toBe(3)
    }
  })
})
