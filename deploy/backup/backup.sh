#!/bin/sh
# Daily PostgreSQL dump with rotation. Runs as the entrypoint of the "backup" container.
# Files: /backups/trainingplan-YYYYmmdd-HHMMSS.sql.gz  (the custom format is not used – plain SQL is easy to restore with psql)
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
HOUR="${BACKUP_HOUR_UTC:-2}"

backup() {
  ts=$(date -u +%Y%m%d-%H%M%S)
  tmp="/backups/.tmp-$ts.sql.gz"
  out="/backups/trainingplan-$ts.sql.gz"
  if pg_dump --no-owner --no-privileges | gzip -9 > "$tmp"; then
    mv "$tmp" "$out"
    echo "[backup] OK $out ($(du -h "$out" | cut -f1))"
  else
    rm -f "$tmp"
    echo "[backup] ERROR: pg_dump failed" >&2
    return 1
  fi
  # rotation
  find /backups -name 'trainingplan-*.sql.gz' -mtime +"$KEEP_DAYS" -print -delete | sed 's/^/[backup] removed old: /'
}

echo "[backup] start; godzina UTC=$HOUR, retencja=$KEEP_DAYS dni"
# first dump right after start (verifies that the connection and permissions work)
backup || true
while true; do
  now=$(date -u +%s)
  next=$(date -u -d "$(date -u +%Y-%m-%d) $(printf '%02d' "$HOUR"):00:00" +%s 2>/dev/null || echo $((now + 86400)))
  [ "$next" -le "$now" ] && next=$((next + 86400))
  sleep $((next - now))
  backup || true
done
