# Kopie zapasowe i przywracanie

Kontener `backup` robi `pg_dump` zaraz po starcie i potem codziennie o `BACKUP_HOUR_UTC`, kompresuje do
`/backups/trainingplan-<data>.sql.gz` (wolumen `backups`) i usuwa pliki starsze niż `BACKUP_KEEP_DAYS` (domyślnie 14).

> **Kopia na tym samym serwerze nie jest kopią zapasową.** Wolumen `backups` chroni przed błędem aplikacji lub
> pomyłką, ale nie przed utratą maszyny. Skopiuj pliki poza serwer (np. `rclone sync` do S3/R2/Backblaze,
> zadanie cron na hoście) albo – prościej – użyj zarządzanej bazy z automatycznymi backupami i PITR.

## Sprawdzenie, że backupy powstają

```sh
docker compose -f deploy/docker-compose.prod.yml logs backup
docker compose -f deploy/docker-compose.prod.yml exec backup ls -lh /backups
```

## Przywracanie (test **koniecznie** przed potrzebą!)

1. Zatrzymaj aplikację: `docker compose -f deploy/docker-compose.prod.yml stop backend`
2. Utwórz czystą bazę:
   ```sh
   docker compose -f deploy/docker-compose.prod.yml exec db psql -U trainingplan -d postgres \
     -c "DROP DATABASE trainingplan" -c "CREATE DATABASE trainingplan OWNER trainingplan"
   ```
3. Wczytaj zrzut:
   ```sh
   docker compose -f deploy/docker-compose.prod.yml exec -T backup sh -c \
     "gunzip -c /backups/trainingplan-XXXXXXXX-XXXXXX.sql.gz | psql -v ON_ERROR_STOP=1 --single-transaction"
   ```
4. Uruchom aplikację: `docker compose -f deploy/docker-compose.prod.yml start backend` (Flyway zweryfikuje schemat).

Zdjęcia ćwiczeń nie są w zrzucie bazy – przy `STORAGE_TYPE=local` kopiuj wolumen `uploads`, przy S3 włącz
wersjonowanie bucketu.
