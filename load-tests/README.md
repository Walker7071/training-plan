# Testy obciążeniowe (k6)

| Skrypt | Cel | Czas |
|---|---|---|
| `smoke.js` | lekki ruch odczytowy, progi p95 – uruchamiany w CI | ~35 s |
| `load.js`  | pełna ścieżka użytkownika (rejestracja, plan, trening, eksport PDF) pod obciążeniem | ~2 min |

```sh
# stos bez limitera żądań (inaczej k6 zostanie ścięty przez rate limiting z jednego IP)
RATE_LIMIT_ENABLED=false docker compose up -d --build db backend

docker run --rm --network host -v "$PWD/load-tests:/scripts" -e BASE_URL=http://localhost:8080 grafana/k6 run /scripts/smoke.js
docker run --rm --network host -v "$PWD/load-tests:/scripts" -e BASE_URL=http://localhost:8080 -e VUS=50 grafana/k6 run /scripts/load.js
```

> `load.js` tworzy konta (`k6-*@loadtest.local`) – uruchamiaj na bazie testowej.
> Na Docker Desktop (Windows/macOS) `--network host` nie łączy z hostem – użyj `-e BASE_URL=http://host.docker.internal:8080`.

Wyniki (p95 czasu odpowiedzi, błędy) porównuj z panelem Grafany („Training Plan – przegląd”, profil `monitoring`).
