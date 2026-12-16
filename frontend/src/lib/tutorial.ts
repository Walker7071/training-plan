import { t } from '../i18n'
/** Extracts the video ID from typical YouTube URLs (watch, youtu.be, shorts, embed). */
export function youtubeId(url?: string | null): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\.|^m\./, '')
    let id: string | null = null
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0]
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v')
      else {
        const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)
        id = m ? m[1] : null
      }
    }
    return id && /^[\w-]{6,20}$/.test(id) ? id : null
  } catch {
    return null
  }
}

export interface Tutorial {
  /** URL to open in a new tab */
  url: string
  /** true = a video chosen by an admin; false = a tutorial search for the exercise name */
  direct: boolean
  /** YouTube video ID, if it can be played in the app */
  embedId: string | null
}

/**
 * Every exercise has a tutorial: a video chosen by an admin (`videoUrl`) or – when there is none –
 * a search for instructions by name. We do not guess specific videos.
 */
export function tutorialFor(name: string, videoUrl?: string | null): Tutorial {
  if (videoUrl && /^https?:\/\//i.test(videoUrl)) {
    return { url: videoUrl, direct: true, embedId: youtubeId(videoUrl) }
  }
  const q = encodeURIComponent(t('{name} how to perform technique', { name }))
  return { url: `https://www.youtube.com/results?search_query=${q}`, direct: false, embedId: null }
}
