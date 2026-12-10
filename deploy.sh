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

  echo "== Restart aplikasi"
  supervisorctl restart dpo-finance
  echo "Selesai: $(git log -1 --format='%h %s')"
}

# Dibungkus fungsi agar seluruh skrip terbaca dulu sebelum git mengganti file ini
main "$@"
