#!/usr/bin/env bash
# Agar Nginx membaca IP asli pengunjung saat situs lewat Cloudflare (header CF-Connecting-IP).
# Hanya alamat milik Cloudflare yang dipercaya, jadi header palsu dari akses langsung diabaikan.
# Hanya mengubah blok situs dpo-finance, tidak menyentuh situs lain. Aman dijalankan berulang
# (dipanggil deploy.sh dan cron mingguan untuk memperbarui daftar IP Cloudflare).
set -euo pipefail

SNIP=/etc/nginx/snippets/cloudflare-realip.conf
SITE=${NGINX_SITE:-/etc/nginx/sites-available/dpo-finance}
BARIS='    include /etc/nginx/snippets/cloudflare-realip.conf;'

baru=$(mktemp); trap 'rm -f "$baru"' EXIT
{
  echo "# Dibuat otomatis oleh dpo-finance/scripts/cloudflare-realip.sh — jangan diubah manual"
  for daftar in ips-v4 ips-v6; do
    curl -fsS --max-time 20 "https://www.cloudflare.com/$daftar" | while read -r r || [ -n "$r" ]; do
      [[ "$r" =~ ^[0-9a-fA-F:.]+/[0-9]+$ ]] && echo "set_real_ip_from $r;"
    done
  done
  echo "real_ip_header CF-Connecting-IP;"
} > "$baru"

if [ "$(grep -c '^set_real_ip_from' "$baru")" -lt 10 ]; then
  echo "   daftar IP Cloudflare gagal diambil, konfigurasi lama dipertahankan" >&2
  exit 0
fi

berubah=0
mkdir -p "$(dirname "$SNIP")"
if ! cmp -s "$baru" "$SNIP" 2>/dev/null; then
  [ -f "$SNIP" ] && cp "$SNIP" "$SNIP.lama"
  cp "$baru" "$SNIP"; chmod 644 "$SNIP"; berubah=1
fi

cadangan=""
if [ -f "$SITE" ] && ! grep -qF "cloudflare-realip.conf" "$SITE"; then
  cadangan="$SITE.sebelum-cloudflare"
  cp "$SITE" "$cadangan"
  # Sisipkan di blok HTTPS situs ini, tepat setelah client_max_body_size
  sed -i "0,/client_max_body_size/{/client_max_body_size/a\\
$BARIS
}" "$SITE"
  berubah=1
fi

[ "$berubah" = 1 ] || { echo "   IP Cloudflare sudah terbaru"; exit 0; }

if nginx -t 2>/dev/null; then
  systemctl reload nginx
  echo "   Nginx membaca IP asli dari Cloudflare ($(grep -c '^set_real_ip_from' "$SNIP") rentang IP)"
else
  echo "   nginx -t gagal, perubahan dibatalkan" >&2
  [ -n "$cadangan" ] && cp "$cadangan" "$SITE"
  [ -f "$SNIP.lama" ] && cp "$SNIP.lama" "$SNIP" || rm -f "$SNIP"
  nginx -t
  exit 1
fi
