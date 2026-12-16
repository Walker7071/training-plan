import { describe, expect, it } from 'vitest'
import { tutorialFor, youtubeId } from './tutorial'

describe('youtubeId', () => {
  it('rozpoznaje popularne formaty adresów', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=abc123XYZ_-')).toBe('abc123XYZ_-')
    expect(youtubeId('https://youtu.be/abc123XYZ_-?t=5')).toBe('abc123XYZ_-')
    expect(youtubeId('https://youtube.com/shorts/abc123XYZ_-')).toBe('abc123XYZ_-')
    expect(youtubeId('https://www.youtube.com/embed/abc123XYZ_-')).toBe('abc123XYZ_-')
  })
  it('odrzuca obce domeny i śmieci', () => {
    expect(youtubeId('https://evil.example/watch?v=abc123XYZ')).toBeNull()
    expect(youtubeId('javascript:alert(1)')).toBeNull()
    expect(youtubeId('nie-adres')).toBeNull()
    expect(youtubeId(undefined)).toBeNull()
  })
})

describe('tutorialFor', () => {
  it('używa filmu admina, gdy jest', () => {
    const t = tutorialFor('Martwy ciąg', 'https://youtu.be/abc123XYZ_-')
    expect(t.direct).toBe(true)
    expect(t.embedId).toBe('abc123XYZ_-')
  })
  it('bez filmu buduje wyszukiwanie z zakodowaną nazwą', () => {
    const t = tutorialFor('Wyciskanie żołnierskie (OHP)')
    expect(t.direct).toBe(false)
    expect(t.url.startsWith('https://www.youtube.com/results?search_query=')).toBe(true)
    expect(t.url).toContain(encodeURIComponent('Wyciskanie żołnierskie (OHP)'))
  })
  it('nie przepuszcza adresów spoza http(s)', () => {
    expect(tutorialFor('X', 'javascript:alert(1)').direct).toBe(false)
  })
})
