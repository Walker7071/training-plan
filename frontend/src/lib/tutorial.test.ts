import { describe, expect, it } from 'vitest'
import { tutorialFor, youtubeId } from './tutorial'

describe('youtubeId', () => {
  it('recognizes common URL formats', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=abc123XYZ_-')).toBe('abc123XYZ_-')
    expect(youtubeId('https://youtu.be/abc123XYZ_-?t=5')).toBe('abc123XYZ_-')
    expect(youtubeId('https://youtube.com/shorts/abc123XYZ_-')).toBe('abc123XYZ_-')
    expect(youtubeId('https://www.youtube.com/embed/abc123XYZ_-')).toBe('abc123XYZ_-')
  })
  it('rejects foreign domains and junk', () => {
    expect(youtubeId('https://evil.example/watch?v=abc123XYZ')).toBeNull()
    expect(youtubeId('javascript:alert(1)')).toBeNull()
    expect(youtubeId('nie-adres')).toBeNull()
    expect(youtubeId(undefined)).toBeNull()
  })
})

describe('tutorialFor', () => {
  it('uses the admin video when present', () => {
    const t = tutorialFor('Deadlift', 'https://youtu.be/abc123XYZ_-')
    expect(t.direct).toBe(true)
    expect(t.embedId).toBe('abc123XYZ_-')
  })
  it('without a video it builds a search with the encoded name', () => {
    const t = tutorialFor('Overhead press (OHP)')
    expect(t.direct).toBe(false)
    expect(t.url.startsWith('https://www.youtube.com/results?search_query=')).toBe(true)
    expect(t.url).toContain(encodeURIComponent('Overhead press (OHP)'))
  })
  it('does not let through non-http(s) addresses', () => {
    expect(tutorialFor('X', 'javascript:alert(1)').direct).toBe(false)
  })
})
