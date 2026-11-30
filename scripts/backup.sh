#!/usr/bin/env bash
# Backup do banco PostgreSQL com rotação.
# Uso: DATABASE_URL=postgres://... ./scripts/backup.sh [pasta-destino] [dias-de-retenção]
# Agende diariamente (ex.: cron "0 4 * * * cd /app && ./scripts/backup.sh /backups 30").
# Em bancos gerenciados (Supabase, Neon, RDS), ative também o backup automático do provedor.
set -euo pipefail
DEST="${1:-./backups}"
KEEP_DAYS="${2:-30}"
: "${DATABASE_URL:?Defina DATABASE_URL}"
mkdir -p "$DEST"
FILE="$DEST/vilafratelli-$(date +%Y%m%d-%H%M%S).dump"
pg_dump --format=custom --no-owner --no-privileges --file="$FILE" "$DATABASE_URL"
chmod 600 "$FILE"
echo "Backup criado: $FILE ($(du -h "$FILE" | cut -f1))"
# Uploads locais (fotos enviadas pelo painel)
if [ -d storage/uploads ]; then
  tar -czf "$DEST/uploads-$(date +%Y%m%d-%H%M%S).tar.gz" -C storage uploads
fi
find "$DEST" -maxdepth 1 -type f \( -name 'vilafratelli-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +"$KEEP_DAYS" -print -delete
# Restaurar: pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" arquivo.dump
