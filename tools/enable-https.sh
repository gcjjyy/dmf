#!/bin/bash
# Run with sudo on the DMF host. Issues a certificate, then serves HTTPS and
# redirects HTTP. Certbot edits only the dmf.oscc.kr server block and renews it.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 077
domain=dmf.oscc.kr
config=/etc/nginx/conf.d/dmf.conf
die() { printf '%s\n' "$1" >&2; exit 1; }
(( EUID == 0 )) || die 'sudo로 실행해 주세요.'
[[ -f "$config" && ! -L "$config" ]] || die 'dmf.conf가 일반 파일이 아닙니다.'
exec 9<"${config%/*}"
flock -n 9 || die '이미 설정을 변경하고 있습니다.'
nginx -t || die '기존 nginx 설정에 오류가 있어 중단합니다.'

# Resolve to this host so the check does not depend on router loopback.
check() {
  local headers
  curl -fsS -o /dev/null -m 10 --resolve "$domain:443:127.0.0.1" "https://$domain/" || return 1
  headers=$(curl -sSI -m 10 --resolve "$domain:80:127.0.0.1" "http://$domain/battle.html") || return 1
  grep -qi "^location: https://$domain/battle.html" <<<"$headers"
}

# Backup files do not match conf.d/*.conf.
backup=$(mktemp "$config.before-https.XXXXXX")
cp --preserve=all "$config" "$backup"
printf '백업을 %s에 저장했습니다.\n' "$backup"
changed=1
cleanup() {
  (( changed )) || return 0
  trap - EXIT
  printf '이전 설정으로 복구합니다. 백업 파일은 %s입니다.\n' "$backup" >&2
  cp --preserve=all "$backup" "$config" || die '백업에서 직접 복구해 주세요.'
  nginx -t && systemctl reload nginx || die '설정은 복구됐습니다. nginx 상태를 확인해 주세요.'
  exit 1
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

# Reuses the registered Let's Encrypt account and any certificate not yet due.
certbot --nginx --non-interactive --keep-until-expiring --redirect \
  --cert-name "$domain" -d "$domain"
nginx -t
systemctl reload nginx

ok=0
for _ in 1 2 3 4 5; do
  sleep 1
  if check; then ok=1; break; fi
done
(( ok )) || die 'HTTPS 접속 또는 HTTP 이동을 확인하지 못했습니다.'
changed=0
printf '적용했습니다: https://%s\n' "$domain"
