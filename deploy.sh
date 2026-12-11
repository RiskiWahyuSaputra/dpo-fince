#!/usr/bin/env bash
# Update DPO Finance di server dari GitHub. Jalankan di VPS:  bash /var/www/dpo-finance/deploy.sh
# .env, node_modules, dan dist tidak tersentuh oleh git (ada di .gitignore).
set -euo pipefail

main() {
  cd "$(dirname "$0")"
  export PATH="${NODE_DIR:-/root/.nvm/versions/node/v22.19.0/bin}:$PATH"

  echo "== Ambil kode terbaru dari GitHub"
  git fetch origin main
  git reset --hard origin/main

  echo "== Pasang dependensi, migrasi database, build"
  npm ci --no-audit --no-fund
  npm run db:migrate
  npm run build

  echo "== Jadwal backup harian database (02.30 WIB, disimpan 14 hari)"
  local cron=/etc/cron.d/dpo-finance-backup
  # 02.30 WIB, dikonversi ke zona waktu server (mis. server UTC -> 19.30 hari sebelumnya)
  local off sign jam_server
  off="$(date +%z)"; sign="${off:0:1}"; jam_server=$((10#${off:1:2}))
  [ "$sign" = "-" ] && jam_server=$((-jam_server))
  local jam=$(( ((2 - 7 + jam_server) % 24 + 24) % 24 ))
  local isi="30 $jam * * * root bash $(pwd)/scripts/backup-harian.sh >> /var/log/dpo-finance-backup.log 2>&1"
  if [ "$(cat "$cron" 2>/dev/null)" != "$isi" ]; then
    printf '%s\n' "$isi" > "$cron"
    chmod 644 "$cron"
    echo "   jadwal dipasang: $cron"
  fi

  echo "== IP asli pengunjung lewat Cloudflare (Nginx real_ip)"
  bash scripts/cloudflare-realip.sh || echo "   (dilewati: $?)"
  local cron_cf=/etc/cron.d/dpo-finance-cloudflare-ip
  local isi_cf="17 4 * * 1 root bash $(pwd)/scripts/cloudflare-realip.sh >> /var/log/dpo-finance-cloudflare.log 2>&1"
  if [ "$(cat "$cron_cf" 2>/dev/null)" != "$isi_cf" ]; then
    printf '%s\n' "$isi_cf" > "$cron_cf"
    chmod 644 "$cron_cf"
  fi

  echo "== Restart aplikasi"
  supervisorctl restart dpo-finance
  echo "Selesai: $(git log -1 --format='%h %s')"
}

# Dibungkus fungsi agar seluruh skrip terbaca dulu sebelum git mengganti file ini
main "$@"
