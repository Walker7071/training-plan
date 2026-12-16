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

describe('offline queue of workout sets', () => {
  beforeEach(() => {
    localStorage.clear()
    put.mockReset()
  })

  it('a newer write of the same set replaces the older one', () => {
    enqueueSet(item(1, 5))
    enqueueSet(item(2, 6))
    enqueueSet(item(1, 8))
    expect(pendingCount()).toBe(2)
    expect(JSON.parse(localStorage.getItem('tp.offline-queue')!).find((q: QueuedSet) => q.body.setNumber === 1).body.reps).toBe(8)
  })

  it('flushes pending sets and empties the queue', async () => {
    put.mockResolvedValue({})
    enqueueSet(item(1, 5))
    enqueueSet(item(2, 6))
    await flushQueue()
    expect(put).toHaveBeenCalledTimes(2)
    expect(put).toHaveBeenCalledWith('/workouts/7/sets', expect.objectContaining({ setNumber: 1 }))
    expect(pendingCount()).toBe(0)
  })

  it('stops flushing and keeps the queue when offline', async () => {
    put.mockRejectedValue(networkError())
    enqueueSet(item(1, 5))
    enqueueSet(item(2, 6))
    await flushQueue()
    expect(put).toHaveBeenCalledTimes(1)
    expect(pendingCount()).toBe(2)
  })

  it('drops sets rejected by the server without blocking the rest', async () => {
    put.mockRejectedValueOnce(httpError(404)).mockResolvedValueOnce({})
    enqueueSet(item(1, 5))
    enqueueSet(item(2, 6))
    await flushQueue()
    expect(put).toHaveBeenCalledTimes(2)
    expect(pendingCount()).toBe(0)
  })

  it('does not delete a newer version of a set saved during the upload', async () => {
    enqueueSet(item(1, 5))
    put.mockImplementationOnce(async () => {
      enqueueSet(item(1, 9)) // the user changed the value while the request was in flight
      return {}
    })
    await flushQueue()
    expect(pendingCount()).toBe(1)
    expect(JSON.parse(localStorage.getItem('tp.offline-queue')!)[0].body.reps).toBe(9)
  })
})
