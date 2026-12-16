# Backups and restore

The `backup` container runs `pg_dump` right after start and then daily at `BACKUP_HOUR_UTC`, compresses it to
`/backups/trainingplan-<date>.sql.gz` (the `backups` volume) and removes files older than `BACKUP_KEEP_DAYS` (14 by default).

> **A copy on the same server is not a backup.** The `backups` volume protects against an application bug or a
> mistake, but not against losing the machine. Copy the files off the server (e.g. `rclone sync` to S3/R2/Backblaze,
> a cron job on the host) or – simpler – use a managed database with automatic backups and PITR.

## Checking that backups are created

```sh
docker compose -f deploy/docker-compose.prod.yml logs backup
docker compose -f deploy/docker-compose.prod.yml exec backup ls -lh /backups
```

## Restore (test it **before** you need it!)

1. Stop the application: `docker compose -f deploy/docker-compose.prod.yml stop backend`
2. Create a clean database:
   ```sh
   docker compose -f deploy/docker-compose.prod.yml exec db psql -U trainingplan -d postgres \
     -c "DROP DATABASE trainingplan" -c "CREATE DATABASE trainingplan OWNER trainingplan"
   ```
3. Load the dump:
   ```sh
   docker compose -f deploy/docker-compose.prod.yml exec -T backup sh -c \
     "gunzip -c /backups/trainingplan-XXXXXXXX-XXXXXX.sql.gz | psql -v ON_ERROR_STOP=1 --single-transaction"
   ```
4. Start the application: `docker compose -f deploy/docker-compose.prod.yml start backend` (Flyway will verify the schema).

Exercise photos are not part of the database dump – with `STORAGE_TYPE=local` copy the `uploads` volume, with S3 enable
bucket versioning.
