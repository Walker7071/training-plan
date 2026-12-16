# Load tests (k6)

| Script | Purpose | Duration |
|---|---|---|
| `smoke.js` | light read traffic, p95 thresholds – runs in CI | ~35 s |
| `load.js`  | the full user path (sign-up, plan, workout, PDF export) under load | ~2 min |

```sh
# stack without the request limiter (otherwise k6 gets throttled by rate limiting from a single IP)
RATE_LIMIT_ENABLED=false docker compose up -d --build db backend

docker run --rm --network host -v "$PWD/load-tests:/scripts" -e BASE_URL=http://localhost:8080 grafana/k6 run /scripts/smoke.js
docker run --rm --network host -v "$PWD/load-tests:/scripts" -e BASE_URL=http://localhost:8080 -e VUS=50 grafana/k6 run /scripts/load.js
```

> `load.js` creates accounts (`k6-*@loadtest.local`) – run it against a test database.
> On Docker Desktop (Windows/macOS) `--network host` does not reach the host – use `-e BASE_URL=http://host.docker.internal:8080`.

Compare the results (p95 response time, errors) with the Grafana dashboard (“Training Plan – overview”, `monitoring` profile).
