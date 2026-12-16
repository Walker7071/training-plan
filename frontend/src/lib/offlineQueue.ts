import axios from 'axios'
import { useEffect, useState } from 'react'
import { api } from '../api/client'

/** Seria zapisana lokalnie, gdy nie było sieci – wysyłana po jej powrocie. */
export interface QueuedSet {
  workoutId: number
  body: {
    exerciseId: number
    exercisePosition: number
    setNumber: number
    plannedReps: number | null
    reps: number | null
    weight: number | null
    rpe: number | null
    completed: boolean
  }
}

const KEY = 'tp.offline-queue'
const EVENT = 'tp:queue'

function read(): QueuedSet[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as QueuedSet[]
  } catch {
    return []
  }
}
function write(items: QueuedSet[]) {
  localStorage.setItem(KEY, JSON.stringify(items))
  window.dispatchEvent(new Event(EVENT))
}

const sameSet = (a: QueuedSet, b: QueuedSet) =>
  a.workoutId === b.workoutId && a.body.exerciseId === b.body.exerciseId && a.body.exercisePosition === b.body.exercisePosition && a.body.setNumber === b.body.setNumber

/** Błąd „bez odpowiedzi serwera” = brak sieci (a nie np. walidacja 400). */
export const isNetworkError = (e: unknown) => axios.isAxiosError(e) && !e.response

/** Dodaje serię do kolejki; nowszy zapis tej samej serii zastępuje starszy. */
export function enqueueSet(item: QueuedSet) {
  write([...read().filter((q) => !sameSet(q, item)), item])
}

export const pendingCount = () => read().length

let flushing = false

/** Wysyła zaległe serie po kolei. Zatrzymuje się przy braku sieci; odrzucone przez serwer (4xx) porzuca. */
export async function flushQueue(): Promise<void> {
  if (flushing) return
  flushing = true
  try {
    for (const item of read()) {
      try {
        await api.put(`/workouts/${item.workoutId}/sets`, item.body)
      } catch (e) {
        if (isNetworkError(e)) return
        // odrzucone przez serwer (np. trening usunięty) – porzucamy, by nie blokować reszty kolejki
      }
      // usuwamy tylko, jeśli w trakcie wysyłki nie zapisano nowszej wersji tej serii
      const current = read()
      const latest = current.find((q) => sameSet(q, item))
      if (latest && JSON.stringify(latest.body) === JSON.stringify(item.body)) write(current.filter((q) => !sameSet(q, item)))
    }
  } finally {
    flushing = false
  }
}

/** Liczba zmian oczekujących na synchronizację + automatyczna wysyłka po powrocie sieci. */
export function useOfflineQueue() {
  const [count, setCount] = useState(pendingCount())
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setCount(pendingCount())
    const goOnline = () => {
      setOnline(true)
      void flushQueue()
    }
    const goOffline = () => setOnline(false)
    window.addEventListener(EVENT, update)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    if (navigator.onLine) void flushQueue()
    return () => {
      window.removeEventListener(EVENT, update)
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])
  return { count, online }
}
