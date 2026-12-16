import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'

vi.mock('../api/client', () => ({ api: { put: vi.fn() } }))
import { api } from '../api/client'
import { enqueueSet, flushQueue, pendingCount, type QueuedSet } from './offlineQueue'

const put = api.put as unknown as ReturnType<typeof vi.fn>
const item = (setNumber: number, reps: number): QueuedSet => ({
  workoutId: 7,
  body: { exerciseId: 1, exercisePosition: 0, setNumber, plannedReps: 8, reps, weight: 60, rpe: null, completed: true },
})
const networkError = () => new AxiosError('Network Error', 'ERR_NETWORK')
const httpError = (status: number) => new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, { status } as never)

describe('kolejka offline serii treningowych', () => {
  beforeEach(() => {
    localStorage.clear()
    put.mockReset()
  })

  it('nowszy zapis tej samej serii zastępuje starszy', () => {
    enqueueSet(item(1, 5))
    enqueueSet(item(2, 6))
    enqueueSet(item(1, 8))
    expect(pendingCount()).toBe(2)
    expect(JSON.parse(localStorage.getItem('tp.offline-queue')!).find((q: QueuedSet) => q.body.setNumber === 1).body.reps).toBe(8)
  })

  it('wysyła zaległe serie i opróżnia kolejkę', async () => {
    put.mockResolvedValue({})
    enqueueSet(item(1, 5))
    enqueueSet(item(2, 6))
    await flushQueue()
    expect(put).toHaveBeenCalledTimes(2)
    expect(put).toHaveBeenCalledWith('/workouts/7/sets', expect.objectContaining({ setNumber: 1 }))
    expect(pendingCount()).toBe(0)
  })

  it('przy braku sieci zatrzymuje wysyłkę i zachowuje kolejkę', async () => {
    put.mockRejectedValue(networkError())
    enqueueSet(item(1, 5))
    enqueueSet(item(2, 6))
    await flushQueue()
    expect(put).toHaveBeenCalledTimes(1)
    expect(pendingCount()).toBe(2)
  })

  it('porzuca serie odrzucone przez serwer, nie blokując pozostałych', async () => {
    put.mockRejectedValueOnce(httpError(404)).mockResolvedValueOnce({})
    enqueueSet(item(1, 5))
    enqueueSet(item(2, 6))
    await flushQueue()
    expect(put).toHaveBeenCalledTimes(2)
    expect(pendingCount()).toBe(0)
  })

  it('nie kasuje nowszej wersji serii zapisanej w trakcie wysyłki', async () => {
    enqueueSet(item(1, 5))
    put.mockImplementationOnce(async () => {
      enqueueSet(item(1, 9)) // użytkownik zmienił wartość, gdy trwało żądanie
      return {}
    })
    await flushQueue()
    expect(pendingCount()).toBe(1)
    expect(JSON.parse(localStorage.getItem('tp.offline-queue')!)[0].body.reps).toBe(9)
  })
})
