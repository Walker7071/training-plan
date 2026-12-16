> 🇬🇧 [English version](PRODUCTION.md) · 🇵🇱 Wersja polska (ten plik)

# Produkcja i skalowanie – co jest gotowe, a co wymaga Twoich kont

Ten dokument jest celowo szczery: rozdziela to, co jest **zaimplementowane i przetestowane w repozytorium**, od tego,
co wymaga **zewnętrznych kont, kluczy lub decyzji prawnych**, których nie da się „zrobić w kodzie”.

## 1. Status

| Obszar | Stan | Jak zweryfikowano |
|---|---|---|
| Reset hasła, potwierdzenie e-mail, blokada konta, zmiana hasła | ✅ kod + testy | testy integracyjne (jednorazowość tokenów, unieważnienie sesji, blokada po 5 próbach) |
| Rate limiting | ✅ kod + testy, **per instancja** | test z realnymi odpowiedziami 429 i `Retry-After` |
| Wysyłka e-mail | ✅ kod; lokalnie przez Mailpit | w produkcji wymaga **konta SMTP** (Postmark/SES/Resend…) |
| RODO: eksport, usunięcie, dziennik dostępu, zgoda | ✅ kod + testy | testy integracyjne |
| Polityka prywatności / regulamin | ⚠️ **szablon** | wymaga uzupełnienia danych administratora i **weryfikacji prawnej** |
| Logi JSON, metryki Prometheus, dashboard Grafany | ✅ | metryki sprawdzone w teście integracyjnym i w działającym stosie |
| Sentry | ✅ kod, domyślnie wyłączony | wymaga **konta Sentry** (`SENTRY_DSN`); frontend nie raportuje błędów do Sentry |
| Cache (Caffeine) | ✅ | test unieważniania |
| Eksport w osobnej puli wątków | ✅ | test eksportu PDF/DOCX/TXT przez ścieżkę asynchroniczną |
| Zapis pojedynczych serii + kolejka offline | ✅ | testy integracyjne + testy jednostkowe kolejki |
| Zdjęcia ćwiczeń (dysk / S3 / MinIO / R2) | ✅ dysk przetestowany; ⚠️ ścieżka S3 **nieprzetestowana na żywym bucketcie** | wymaga konta S3/R2 lub profilu `storage` (MinIO) |
| PWA (instalacja, offline) | ✅ build + manifest + service worker | działanie offline wymaga wizyty online, by zapełnić cache |
| Web Push | ✅ kod | wymaga **kluczy VAPID** (`npx web-push generate-vapid-keys`); wysyłka do prawdziwych urządzeń niezweryfikowana |
| Stripe (plan PRO trenera) | ✅ logika limitów i weryfikacja podpisu webhooka przetestowane | Checkout/Portal wymagają **konta Stripe** i kluczy testowych; przepływ płatności nie był uruchomiony na żywo |
| Docker Compose produkcyjny, Caddy, backupy | ✅ pliki; składnię sprawdza CI | **nie wdrożono** na żadnym serwerze – wymaga Twojego serwera i domeny |
| CI/CD (release → GHCR, deploy po SSH) | ✅ pliki | wymaga repozytorium na GitHubie i sekretów (`DEPLOY_*`) |
| Testy obciążeniowe k6 | ✅ skrypty, uruchomione lokalnie | wyniki zależą od sprzętu; nie jest to benchmark produkcyjny |

## 2. Co trzeba zrobić, żeby wejść na produkcję

1. **Serwer + domena** – dowolny VPS (2 vCPU / 4 GB wystarczy na start) lub platforma kontenerowa. Rekord DNS A → serwer.
2. **Sekrety** – skopiuj `deploy/.env.prod.example` do `deploy/.env.prod`, uzupełnij (`openssl rand -base64 48`).
   Profil `prod` **odmówi startu**, jeśli `JWT_SECRET`/`ADMIN_PASSWORD` są domyślne lub `SEED_DEMO=true`.
3. **SMTP** – konto u dostawcy poczty transakcyjnej + rekordy SPF/DKIM/DMARC dla domeny nadawcy (bez nich e-maile trafią do spamu).
4. **Baza** – kontener `db` + kontener `backup` wystarczą na start, ale **skopiuj backupy poza serwer**. Docelowo zarządzana baza
   (RDS/Cloud SQL/Neon/Supabase…) z automatycznymi kopiami i PITR – wystarczy zmienić `DB_URL`.
5. **Wdrożenie** – `docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.prod up -d`. Caddy sam uzyska certyfikat.
6. **Przetestuj przywracanie backupu** ([deploy/backup/README.md](../deploy/backup/README.md)) zanim będzie potrzebne.
7. **Dokumenty prawne** – uzupełnij `VITE_OPERATOR_NAME`/`VITE_CONTACT_EMAIL` (build-arg obrazu frontendu) i skonsultuj treść z prawnikiem.
   Dane o masie ciała i tkance tłuszczowej mogą być *danymi dotyczącymi zdrowia* (art. 9 RODO) – to wymaga świadomej decyzji.

## 3. Skalowanie – co działa przy wielu instancjach, a co nie

Backend jest bezstanowy (JWT), więc można uruchomić kilka kopii za load balancerem. **Zanim to zrobisz**, pamiętaj o stanie w pamięci:

| Element | Zachowanie przy N instancjach | Jak naprawić, gdy będzie potrzeba |
|---|---|---|
| Rate limiting | limit liczony **osobno w każdej instancji** (efektywny limit × N) | Redis (Bucket4j + Redis) lub limit na bramce (Caddy/Cloudflare/API gateway) |
| Blokada konta po błędnych logowaniach | ✅ działa globalnie (stan w bazie) | – |
| Cache Caffeine | każda instancja ma własny; po zmianie katalogu inne instancje widzą stare dane do 5 min | Redis (`@Cacheable` bez zmian) lub krótszy TTL |
| Zdjęcia `STORAGE_TYPE=local` | ❌ plik jest tylko na jednej instancji | użyj `s3` |
| Dziennik dostępu (deduplikacja) | deduplikacja w pamięci → przy N instancjach możliwy 1 wpis więcej na instancję | akceptowalne |
| Eksport PDF/DOCX | osobna pula wątków na instancję; przeciążenie → 503 | przy dużym ruchu: kolejka zadań (np. Redis/RabbitMQ) + worker |

Kolejne wąskie gardła w przybliżonej kolejności: pula połączeń do bazy (`hikaricp_connections_pending` w Grafanie) → zapytania
bez indeksu (`pg_stat_statements`) → baza (repliki do odczytu, tylko gdy faktycznie potrzebne).
**Mikroserwisy i Kubernetes nie są potrzebne** na tym etapie – monolit + zarządzana baza obsłuży tysiące aktywnych użytkowników.

## 4. Obserwowalność w praktyce

- **Logi**: `SPRING_PROFILES_ACTIVE=prod,json` → jedna linia JSON na zdarzenie z polem `requestId` (to samo, co nagłówek `X-Request-Id`
  w odpowiedzi – użytkownik może podać je w zgłoszeniu błędu). Zbieraj Lokiem/ELK/CloudWatch.
- **Metryki**: `/actuator/prometheus` (niedostępne z internetu: Caddy zwraca 404; w sieci wewnętrznej opcjonalnie chronione `METRICS_TOKEN`).
  Profil `monitoring` uruchamia Prometheusa i Grafanę z gotowym dashboardem.
- **Alerty**: przykłady reguł w `deploy/monitoring/prometheus.yml` (wymagają Alertmanagera lub alertów Grafany).
- **Sentry**: ustaw `SENTRY_DSN`; PII nie jest wysyłane (`send-default-pii: false`).

## 5. Bezpieczeństwo – świadome kompromisy

- Tokeny JWT trzymane są w `localStorage` (typowe dla SPA; wymaga braku luk XSS – brak `dangerouslySetInnerHTML`, CSP warto dodać na bramce).
  Alternatywą są ciasteczka `HttpOnly` + ochrona CSRF.
- Access token żyje 15 min, refresh token 7 dni, jest rotowany i przechowywany jako skrót.
- Konta demo i domyślne hasła są **wyłącznie deweloperskie**.
- Publiczny adres zdjęć z S3 oznacza, że każdy, kto zna URL, może je pobrać (zdjęcia ćwiczeń nie są danymi osobowymi).
