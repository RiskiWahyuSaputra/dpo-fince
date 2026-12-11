#!/usr/bin/env bash
# Backup harian database DPO Finance di VPS. Dijadwalkan lewat /etc/cron.d/dpo-finance-backup (dipasang deploy.sh).
# Hasil: /var/backups/dpo-finance/dpo_finance-YYYYmmdd-HHMM.sql.gz, disimpan SIMPAN_HARI hari.
# Jalankan manual:  bash /var/www/dpo-finance/scripts/backup-harian.sh
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TUJUAN="${BACKUP_DIR:-/var/backups/dpo-finance}"
SIMPAN_HARI="${SIMPAN_HARI:-14}"

# Ambil koneksi database dari .env aplikasi (tanpa menjalankan isinya sebagai skrip)
nilai() { grep -E "^$1=" "$APP_DIR/.env" | tail -1 | cut -d= -f2- | sed -E 's/^["'\'']|["'\'']$//g'; }
DB_HOST="$(nilai DB_HOST)"; DB_PORT="$(nilai DB_PORT)"; DB_USER="$(nilai DB_USER)"; DB_NAME="$(nilai DB_NAME)"
export MYSQL_PWD="$(nilai DB_PASSWORD)"
DUMP="$(command -v mariadb-dump || command -v mysqldump)"

mkdir -p "$TUJUAN"
chmod 700 "$TUJUAN"
FILE="$TUJUAN/${DB_NAME}-$(date +%Y%m%d-%H%M).sql.gz"
umask 077
"$DUMP" -h "${DB_HOST:-localhost}" -P "${DB_PORT:-3306}" -u "$DB_USER" \
  --single-transaction --routines --default-character-set=utf8mb4 "$DB_NAME" | gzip > "$FILE.tmp"
# Pastikan arsip utuh sebelum dianggap jadi
gzip -t "$FILE.tmp" && mv "$FILE.tmp" "$FILE"

find "$TUJUAN" -name "${DB_NAME}-*.sql.gz" -mtime "+$SIMPAN_HARI" -delete
echo "$(date '+%F %T') backup OK: $FILE ($(du -h "$FILE" | cut -f1))"
