/** Wyciąga ID filmu z typowych adresów YouTube (watch, youtu.be, shorts, embed). */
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
  /** adres do otwarcia w nowej karcie */
  url: string
  /** true = film wskazany przez admina; false = wyszukiwarka tutoriali dla nazwy ćwiczenia */
  direct: boolean
  /** ID filmu YouTube, jeśli da się go odtworzyć w aplikacji */
  embedId: string | null
}

/**
 * Każde ćwiczenie ma tutorial: film wskazany przez admina (`videoUrl`) albo – gdy go brak –
 * wyszukiwanie instruktażu po nazwie. Nie zgadujemy konkretnych filmów.
 */
export function tutorialFor(name: string, videoUrl?: string | null): Tutorial {
  if (videoUrl && /^https?:\/\//i.test(videoUrl)) {
    return { url: videoUrl, direct: true, embedId: youtubeId(videoUrl) }
  }
  const q = encodeURIComponent(`${name} jak wykonać technika`)
  return { url: `https://www.youtube.com/results?search_query=${q}`, direct: false, embedId: null }
}
