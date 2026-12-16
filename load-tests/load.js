// Test obciążeniowy "realistycznego użytkownika": rejestracja → plan → trening z zapisem serii → eksport PDF.
//   docker run --rm --network host -v "$PWD/load-tests:/scripts" -e BASE_URL=http://localhost:8080 -e VUS=50 grafana/k6 run /scripts/load.js
// Wymaga stosu z RATE_LIMIT_ENABLED=false. Każdy VU tworzy własne konto (hasło testowe, konto jednorazowe) –
// uruchamiaj na bazie testowej, nie produkcyjnej.
import http from 'k6/http'
import { check, group, sleep } from 'k6'
import { Trend } from 'k6/metrics'

const BASE = __ENV.BASE_URL || 'http://localhost:8080'
const VUS = Number(__ENV.VUS || 20)
const exportTime = new Trend('export_pdf_ms', true)
const setSaveTime = new Trend('save_set_ms', true)

export const options = {
  stages: [
    { duration: '30s', target: VUS },
    { duration: '1m', target: VUS },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<1000'],
    save_set_ms: ['p(95)<300'],
    export_pdf_ms: ['p(95)<3000'],
  },
}

const json = (token) => ({ headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } })

export default function () {
  const email = `k6-${__VU}-${Date.now()}@loadtest.local`
  const reg = http.post(`${BASE}/api/auth/register`, JSON.stringify({ email, password: 'LoadTest123!', displayName: 'k6', trainer: false, acceptTerms: true }), {
    headers: { 'Content-Type': 'application/json' },
  })
  if (!check(reg, { 'rejestracja 201': (r) => r.status === 201 })) return
  const token = reg.json('accessToken')

  let exerciseId
  group('przeglądanie', () => {
    http.get(`${BASE}/api/muscles`, json(token))
    const list = http.get(`${BASE}/api/exercises?size=24`, json(token))
    exerciseId = list.json('content.0.id')
  })

  let planId
  group('plan', () => {
    const plan = http.post(`${BASE}/api/plans`, JSON.stringify({ name: `Plan k6 ${__VU}` }), json(token))
    planId = plan.json('id')
  })

  let workoutId
  group('trening', () => {
    const w = http.post(`${BASE}/api/workouts`, JSON.stringify({ name: 'k6' }), json(token))
    workoutId = w.json('id')
    for (let n = 1; n <= 4; n++) {
      const r = http.put(
        `${BASE}/api/workouts/${workoutId}/sets`,
        JSON.stringify({ exerciseId, exercisePosition: 0, setNumber: n, reps: 8, weight: 60, completed: true }),
        json(token),
      )
      setSaveTime.add(r.timings.duration)
      check(r, { 'seria zapisana': (x) => x.status === 200 })
      sleep(0.5)
    }
    http.post(`${BASE}/api/workouts/${workoutId}/finish`, JSON.stringify({}), json(token))
  })

  group('eksport', () => {
    const r = http.get(`${BASE}/api/plans/${planId}/export?format=pdf`, json(token))
    exportTime.add(r.timings.duration)
    check(r, { 'pdf 200': (x) => x.status === 200 })
  })

  sleep(1)
}
