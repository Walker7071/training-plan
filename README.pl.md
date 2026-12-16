# 🏋️ Training Plan

🇬🇧 **[English version → README.md](README.md)** · 🇵🇱 Wersja polska (ten plik)

Aplikacja full-stack do **układania planów treningowych** z interaktywnym modelem człowieka, dziennikiem treningowym, trybem trenera i panelem administratora.

[![CI](https://github.com/Walker7071/training-plan/actions/workflows/ci.yml/badge.svg)](https://github.com/Walker7071/training-plan/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-orange) ![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3-6DB33F) ![React](https://img.shields.io/badge/React-18-61DAFB) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791) ![License](https://img.shields.io/badge/license-MIT-blue)

**Java 21 · Spring Boot 3 · PostgreSQL · React 18 · TypeScript · Docker**

> Projekt portfolio zbudowany tak, jak buduje się prawdziwy produkt: z modelem bezpieczeństwa, RODO, obserwowalnością, testami, CI/CD i instrukcją wdrożenia. Uczciwa lista tego, co jest zweryfikowane, a co wymaga zewnętrznych kont (SMTP, Stripe, S3…), jest w [docs/PRODUCTION.pl.md](docs/PRODUCTION.pl.md).

## ⚡ Szybki start

```bash
git clone https://github.com/Walker7071/training-plan.git
cd training-plan
docker compose up --build
```

Aplikacja: **http://localhost:3000** (domyślnie po angielsku – język zmienisz przyciskiem **EN | PL** w nagłówku) · zaloguj się kontem demo (tabela w sekcji [Uruchomienie](#-uruchomienie)) albo załóż własne. Wiadomości e-mail (reset hasła, potwierdzenie, zaproszenia) trafiają do lokalnego podglądu Mailpit: http://localhost:8025.

## 🧱 Stos technologiczny

| Warstwa | Technologie |
|---|---|
| Backend | Java 21, Spring Boot 3.3, Spring Security (JWT), Spring Data JPA, Flyway, Caffeine, Micrometer, OpenPDF, Apache POI |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Hook Form + Zod, Recharts, dnd-kit, PWA (Workbox) |
| Dane | PostgreSQL 16 (migracje Flyway), opcjonalnie S3 / MinIO / Cloudflare R2 na pliki |
| Jakość | JUnit 5 + testy integracyjne na prawdziwym PostgreSQL, Vitest, k6, GitHub Actions |
| Ops | Docker Compose, Caddy (HTTPS), Prometheus + Grafana, logi JSON, Sentry (opcjonalnie) |

![Logowanie](docs/screenshots/login.jpg)

![Edytor planu](docs/screenshots/plan-editor.jpg)

## ✨ Funkcje

### Model człowieka z podświetlanymi mięśniami
- Własna sylwetka w **SVG** (przód i tył, 22 grupy mięśniowe) – [`docs/human-body.svg`](docs/human-body.svg), [wersja z przykładowym podświetleniem](docs/human-body-demo.svg).
- Najechanie / kliknięcie ćwiczenia podświetla mięśnie **główne** i **pomocnicze** (inne kolory).
- Kliknięcie mięśnia na sylwetce **filtruje bazę ćwiczeń**.
- **Mapa ciepła objętości** – ta sama sylwetka pokazuje obciążenie mięśni w dniu, w całym planie i w ostatnich 30 dniach treningów.
- Dodając ćwiczenie do bazy, mięśnie zaznacza się klikając sylwetkę (brak → główny → pomocniczy → brak).

![Baza ćwiczeń z podświetleniem mięśni](docs/screenshots/exercises-bodymap.jpg)

### Tutoriale do ćwiczeń
- Przy każdym ćwiczeniu (baza, edytor planu, dziennik) jest przycisk **„Jak wykonać?”**.
- Admin (lub autor zgłoszenia) może dodać **link do filmu** – film z YouTube odtwarza się w oknie w aplikacji (`youtube-nocookie`), inne adresy otwierają się w nowej karcie.
- Bez ręcznie dodanego linku przycisk otwiera **wyszukiwanie instruktażu** dla nazwy ćwiczenia. Aplikacja nie podstawia „zgadniętych” filmów.
- Adres jest walidowany po stronie serwera (tylko `http(s)://`), a odtwarzacz akceptuje wyłącznie domeny YouTube.

### Plany treningowe
- Dowolna liczba dni, każdy edytowany osobno (serie, zakres powtórzeń, przerwa, ciężar, RPE, **superserie**, uwagi).
- Zmiana kolejności dni i ćwiczeń **drag & drop** (`dnd-kit`), duplikowanie dni i planów, gotowe **szablony** (PPL, Full Body, Upper/Lower).
- **Analiza planu**: wykrywa dysproporcje (pchanie vs ciągnięcie, nogi vs góra, pominięte partie, nadmierna objętość).
- **Udostępnianie linkiem** (publiczny widok tylko do odczytu + klonowanie do własnych planów).
- **Eksport do PDF, DOCX i TXT** (z polskimi znakami).

### Dziennik i postępy
- Start treningu z dnia planu (serie wstępnie wypełnione **ostatnio użytym ciężarem**), zapis serii, RPE, timer przerw, autozapis.
- Wykresy: objętość tygodniowa, progresja w ćwiczeniu (szacowane **1RM wg Epleya**), rekordy, seria tygodni z treningiem.
- Pomiary ciała (waga, tkanka tłuszczowa, obwody) z wykresami.

![Pulpit](docs/screenshots/dashboard.jpg)

### Role: użytkownik / trener / administrator
| Rola | Możliwości |
|---|---|
| **USER** | własne plany, dziennik, pomiary; może *zgłosić* nowe ćwiczenie |
| **TRAINER** | zaprasza podopiecznych (po akceptacji), układa im plany, widzi ich dziennik, statystyki i pomiary |
| **ADMIN** | CRUD bazy ćwiczeń, **moderacja zgłoszeń** (zatwierdź / odrzuć z powodem), zarządzanie użytkownikami |

Zgłoszone ćwiczenie ma status `PENDING` i jest widoczne tylko dla autora, dopóki admin go nie zatwierdzi.

**Przepływ trener–podopieczny:** trener zaprasza użytkownika po e-mailu (powiadomienie mailem i push), podopieczny akceptuje zaproszenie, a trener dostaje wgląd w jego plany, dziennik, statystyki i pomiary. Każde takie wejście jest zapisywane w **dzienniku dostępu**, który podopieczny widzi w ustawieniach konta.

Przykładowe eksporty planu: [PDF](docs/sample-plan.pdf) · [DOCX](docs/sample-plan.docx) · [TXT](docs/sample-plan.txt).

### Gotowość do pracy na dużą skalę

Aplikacja ma wszystko, czego brakuje typowemu projektowi „do CV” przed prawdziwym wdrożeniem. Szczegóły i uczciwa lista ograniczeń: [docs/PRODUCTION.pl.md](docs/PRODUCTION.pl.md).

| Obszar | Co jest zaimplementowane |
|---|---|
| **Zaufanie / bezpieczeństwo** | reset hasła i potwierdzenie e-mail (jednorazowe tokeny, w bazie tylko skrót SHA-256), blokada konta po 5 nieudanych logowaniach, **rate limiting** (token bucket per IP / użytkownik), wyrównany czas odpowiedzi logowania (brak enumeracji kont), unieważnianie sesji po zmianie hasła, nagłówki bezpieczeństwa (HSTS, nosniff, X-Frame-Options), `ProductionGuard` – profil `prod` **odmawia startu** z domyślnymi sekretami |
| **RODO** | zgoda na regulamin i politykę prywatności (z datą i wersją), **eksport wszystkich danych (JSON)**, **usunięcie konta** (kaskadowo), **dziennik dostępu**: użytkownik widzi, kiedy trener przeglądał jego dane |
| **Obserwowalność** | logi JSON z identyfikatorem żądania (`X-Request-Id`), metryki Prometheus (HTTP, JVM, pula połączeń, cache, metryki biznesowe), gotowy dashboard Grafany, opcjonalny Sentry (backend), probes `/actuator/health/{liveness,readiness}` |
| **Wydajność** | cache Caffeine (mięśnie, katalog ćwiczeń – unieważniany przy zapisie), **eksport PDF/DOCX w osobnej, ograniczonej puli wątków** (przeciążenie = 503, nie awaria całej aplikacji), zapis pojedynczych serii zamiast całej sesji, indeksy pod realne zapytania, testy k6 |
| **Pliki** | zdjęcia ćwiczeń: abstrakcja `StorageService` – dysk lokalny (dev) lub **S3 / MinIO / Cloudflare R2**; walidacja sygnatury pliku, nie tylko `Content-Type` |
| **Produkt** | **PWA** (instalacja, powłoka offline, odczyt planów bez sieci, **kolejka offline** zapisu serii z synchronizacją po powrocie sieci), **Web Push** (VAPID), **Stripe** (plan PRO dla trenerów, webhook z weryfikacją podpisu) |
| **Wdrożenie** | `deploy/docker-compose.prod.yml` (Caddy + automatyczne HTTPS, brak otwartych portów bazy, kopie zapasowe z rotacją), obrazy w GHCR, workflow release/deploy, uruchomienie za reverse proxy |

## 🏗️ Architektura

```
┌────────────┐   /api (JSON, JWT)   ┌───────────────────┐        ┌────────────┐
│ React SPA  │ ───────────────────▶ │ Spring Boot (REST) │ ─JPA─▶ │ PostgreSQL │
│ (nginx)    │ ◀─────────────────── │  Security · Flyway │        │            │
└────────────┘                      └───────────────────┘        └────────────┘
```

**Backend** (`backend/`) – pakiety `config · security · domain · repo · dto · service · web`
- Spring Security + **JWT** (access 15 min) i **rotowane refresh tokeny** przechowywane jako skrót SHA-256.
- Autoryzacja na dwóch poziomach: ścieżki wg ról (`SecurityConfig`) oraz reguły właścicielstwa w serwisach (`AccessService` – ja sam lub mój aktywny trener). Dostęp do cudzego zasobu zwraca `404`, nie `403` (brak wycieku istnienia).
- **Flyway** (schemat + dane startowe: 22 mięśnie, 61 ćwiczeń), `ddl-auto=validate`.
- Wyszukiwanie ćwiczeń przez **JPA Specifications** (filtry + podzapytanie `EXISTS` po mięśniu, bez duplikatów przy paginacji).
- **Wzorzec Strategy** w eksporcie: `PlanExporter` → `PdfPlanExporter` (OpenPDF), `DocxPlanExporter` (Apache POI), `TxtPlanExporter`. Nowy format = nowy bean.
- Globalna obsługa błędów (`@RestControllerAdvice`), walidacja Bean Validation, OpenAPI/Swagger.

**Frontend** (`frontend/`) – React + TypeScript + Vite
- TanStack Query (cache/mutacje), React Hook Form + Zod, Tailwind CSS v4, Recharts, dnd-kit, ciemny motyw.
- Własny system designu „Obsidian & Champagne”: ciemny motyw domyślnie (jasny też dostępny), grafit + szampańskie złoto, nagłówki Fraunces / tekst Inter (fonty hostowane lokalnie), ikony Lucide, w pełni responsywny.
- Automatyczne odświeżanie tokenu (single-flight interceptor Axios), lazy-loading tras.
- Komponent `BodyMap` – jedna definicja geometrii prawej połowy ciała, lewa powstaje przez odbicie lustrzane; kody mięśni są wspólnym słownikiem z bazą danych.

### Model danych

```mermaid
erDiagram
    USERS ||--o{ TRAINING_PLANS : owns
    USERS ||--o{ TRAINER_CLIENTS : "trener / podopieczny"
    USERS ||--o{ WORKOUT_SESSIONS : logs
    USERS ||--o{ BODY_MEASUREMENTS : has
    USERS ||--o{ EXERCISES : "zgłasza"
    TRAINING_PLANS ||--o{ TRAINING_DAYS : has
    TRAINING_DAYS ||--o{ DAY_EXERCISES : has
    EXERCISES ||--o{ DAY_EXERCISES : used_in
    EXERCISES ||--o{ EXERCISE_MUSCLES : targets
    MUSCLES ||--o{ EXERCISE_MUSCLES : worked_by
    WORKOUT_SESSIONS ||--o{ WORKOUT_SETS : contains
    EXERCISES ||--o{ WORKOUT_SETS : performed
    TRAINING_PLANS ||--o{ WORKOUT_SESSIONS : "z planu"
```

## 🚀 Uruchomienie

### Docker (najprościej)
```bash
docker compose up --build
```
- Aplikacja: http://localhost:3000
- Swagger UI: http://localhost:8080/swagger-ui.html
- **Mailpit** (podgląd wszystkich e-maili: reset hasła, weryfikacja, zaproszenia): http://localhost:8025
- Opcjonalnie: `docker compose --profile storage up` (MinIO/S3, konsola :9001) · `docker compose --profile monitoring up` (Prometheus :9090, Grafana :3001, login `admin`/`admin`)

Konta demo (tworzone, gdy `SEED_DEMO=true`):

| Rola | E-mail | Hasło |
|---|---|---|
| Użytkownik | `user@trainingplan.local` | `User1234!` |
| Trener | `trainer@trainingplan.local` | `Trainer123!` |
| Admin | `admin@trainingplan.local` | `Admin123!` |

> ⚠️ To konfiguracja **deweloperska** (publiczne hasła demo). Wdrożenie produkcyjne: [`deploy/docker-compose.prod.yml`](deploy/docker-compose.prod.yml) i [docs/PRODUCTION.pl.md](docs/PRODUCTION.pl.md) – profil `prod` nie wystartuje z domyślnymi sekretami.

### Tryb deweloperski
```bash
# 1. baza
docker compose up -d db          # (dodaj w compose `ports: ["5432:5432"]` dla db, jeśli łączysz się z hosta)

# 2. backend (JDK 21, Maven)
cd backend && mvn spring-boot:run

# 3. frontend (Node 20+)
cd frontend && npm install && npm run dev      # http://localhost:5173, proxy /api → :8080
```

## 🧪 Testy
```bash
cd backend  && mvn verify        # testy jednostkowe + integracyjne (Testcontainers / PostgreSQL)
cd frontend && npm test          # Vitest + Testing Library
```
Testy integracyjne uruchamiają prawdziwy PostgreSQL i przechodzą pełne scenariusze przez HTTP: rejestracja i rotacja tokenów, moderacja ćwiczeń, cykl życia planu, eksport PDF/DOCX/TXT, dziennik + statystyki, przepływ trener–podopieczny wraz z izolacją danych między użytkownikami.
Gdy Testcontainers nie widzi Dockera, ustaw `TEST_DB_URL` (np. `jdbc:postgresql://localhost:5432/trainingplan`), aby użyć zewnętrznej bazy.

Dodatkowe scenariusze (31 testów backendu, 20 frontendu): reset hasła i weryfikacja e-mail (jednorazowość tokenów), blokada konta, rate limiting, eksport i usunięcie konta, dziennik dostępu trenera, walidacja uploadu zdjęć (sygnatura pliku), unieważnianie cache, zapis pojedynczych serii, weryfikacja podpisu webhooka Stripe, kolejka offline.

Testy obciążeniowe: [load-tests/](load-tests/README.md) (k6).

CI: [`.github/workflows/ci.yml`](.github/workflows/ci.yml) – build + testy backendu i frontendu, budowa obrazów, walidacja compose produkcyjnego i test dymny k6. Release: [`release.yml`](.github/workflows/release.yml) (obrazy do GHCR po tagu `v*`), [`deploy.yml`](.github/workflows/deploy.yml) (szablon wdrożenia po SSH).

## 🔌 Przegląd API

| Obszar | Endpointy |
|---|---|
| Auth | `POST /api/auth/{register,login,refresh,logout,verify-email,resend-verification,forgot-password,reset-password,change-password}`, `GET /api/auth/me` |
| Konto (RODO) | `GET /api/account/export`, `POST /api/account/delete`, `GET /api/account/access-log` |
| Rozliczenia / push | `GET /api/billing`, `POST /api/billing/{checkout,portal,webhook}`, `POST /api/push/{subscribe,unsubscribe}`, `GET /api/config` |
| Ćwiczenia | `GET /api/muscles`, `GET/POST /api/exercises`, `PUT/DELETE /api/exercises/{id}` (pole `videoUrl` – tutorial), `PUT/DELETE /api/exercises/{id}/image` (zdjęcie) |
| Plany | `/api/plans`, `/api/plans/{id}/days`, `…/days-order`, `…/duplicate`, `…/muscle-volume`, `…/export?format=pdf\|docx\|txt`, `…/share`, `/api/templates` |
| Publiczne | `GET /api/public/plans/{token}`, `…/export` |
| Dziennik | `/api/workouts` (+ `PUT …/{id}/sets` zapis pojedynczej serii, `POST …/{id}/finish`), `/api/stats/{overview,records,exercises/{id}}`, `/api/measurements` |
| Trener | `/api/trainer/clients[/{id}/plans\|workouts]`, `/api/relations/*` |
| Admin | `/api/admin/{stats,users,exercises/pending}`, `POST …/exercises/{id}/approve\|reject` |

Pełna dokumentacja: Swagger UI.

## 🧭 Pomysły na rozwój
- Miniatura sylwetki i zdjęcia ćwiczeń w eksportowanym PDF.
- Periodyzacja (mezocykle, tydzień deload) z automatyczną progresją obciążeń.
- Rate limiting współdzielony między instancjami (Redis) i kolejka zadań dla eksportu przy bardzo dużym ruchu (patrz [docs/PRODUCTION.pl.md](docs/PRODUCTION.pl.md)).
- Rozpoczynanie treningu bez sieci (dziś offline działa zapis serii w już otwartym treningu).

## Licencja
[MIT](LICENSE)
