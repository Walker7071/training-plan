import axios from 'axios'
import { useEffect, useState } from 'react'
import { api } from '../api/client'

/** A set saved locally when there was no network – sent once it is back. */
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

/** An error "without a server response" = no network (as opposed to e.g. a 400 validation error). */
export const isNetworkError = (e: unknown) => axios.isAxiosError(e) && !e.response

/** Adds a set to the queue; a newer write of the same set replaces the older one. */
export function enqueueSet(item: QueuedSet) {
  write([...read().filter((q) => !sameSet(q, item)), item])
}

export const pendingCount = () => read().length

let flushing = false

/** Sends the pending sets one by one. Stops when offline; drops those rejected by the server (4xx). */
export async function flushQueue(): Promise<void> {
  if (flushing) return
  flushing = true
  try {
    for (const item of read()) {
      try {
        await api.put(`/workouts/${item.workoutId}/sets`, item.body)
      } catch (e) {
        if (isNetworkError(e)) return
        // rejected by the server (e.g. the workout was deleted) – drop it so as not to block the rest of the queue
      }
      // remove only if no newer version of this set was saved while sending
      const current = read()
      const latest = current.find((q) => sameSet(q, item))
      if (latest && JSON.stringify(latest.body) === JSON.stringify(item.body)) write(current.filter((q) => !sameSet(q, item)))
    }
  } finally {
    flushing = false
  }
}

/** Number of changes waiting for sync + automatic sending once the network is back. */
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
