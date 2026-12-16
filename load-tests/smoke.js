// A short "smoke" test (k6): checks that key reads work under light load and stay within thresholds.
//   docker run --rm --network host -v "$PWD/load-tests:/scripts" -e BASE_URL=http://localhost:8080 grafana/k6 run /scripts/smoke.js
// Run the stack under test with RATE_LIMIT_ENABLED=false (otherwise the limiter, rightly, cuts traffic from one IP).
import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE = __ENV.BASE_URL || 'http://localhost:8080'

export const options = {
  stages: [
    { duration: '10s', target: 5 },
    { duration: '20s', target: 10 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
    'http_req_duration{name:exercises}': ['p(95)<600'],
  },
}

export function setup() {
  const res = http.post(`${BASE}/api/auth/login`, JSON.stringify({ email: 'user@trainingplan.local', password: 'User1234!' }), {
    headers: { 'Content-Type': 'application/json' },
  })
  check(res, { 'zalogowano': (r) => r.status === 200 })
  return { token: res.json('accessToken') }
}

export default function (data) {
  const params = { headers: { Authorization: `Bearer ${data.token}` } }
  const get = (path, name) => check(http.get(`${BASE}${path}`, { ...params, tags: { name } }), { [`${name} 200`]: (r) => r.status === 200 })

  get('/api/muscles', 'muscles')
  get('/api/exercises?size=24', 'exercises')
  get('/api/exercises?q=przysiad&size=12', 'exercise-search')
  get('/api/plans', 'plans')
  get('/api/workouts?size=10', 'workouts')
  get('/api/stats/overview', 'stats')
  sleep(1)
}
