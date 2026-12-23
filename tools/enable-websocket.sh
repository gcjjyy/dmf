#!/bin/bash
# Run with sudo on the DMF host. Only the two duel routes change.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 077
config=/etc/nginx/conf.d/dmf.conf
die() { printf '%s\n' "$1" >&2; exit 1; }
(( EUID == 0 )) || die 'sudo로 실행해 주세요.'
[[ -f "$config" && ! -L "$config" ]] || die 'dmf.conf가 일반 파일이 아닙니다.'
exec 9<"${config%/*}"
flock -n 9 || die '이미 설정을 변경하고 있습니다.'

# Temporary and backup files do not match conf.d/*.conf.
tmp=$(mktemp "$config.new.XXXXXX")
changed=0
reloading=0
cleanup() {
  if (( changed )); then
    printf '이전 설정으로 복구합니다. 백업 파일은 %s입니다.\n' "$backup" >&2
    cp --preserve=all "$backup" "$tmp" && mv -T "$tmp" "$config" || die '백업에서 직접 복구해 주세요.'
    if (( reloading )); then
      nginx -t && systemctl reload nginx || die '설정은 복구됐습니다. nginx 상태를 확인해 주세요.'
    fi
  fi
  rm -f "$tmp"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
cp --preserve=all "$config" "$tmp"
python3 -I - "$tmp" <<'PY'
import sys
from pathlib import Path
path = Path(sys.argv[1])
original = path.read_bytes()
routes = b'''    location = /api/duel {
        proxy_pass http://localhost:7253;
        proxy_http_version 1.1;
    }

    location = /duel {
        proxy_pass http://localhost:7253;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

'''
base = original.replace(routes, b'', 1)
lines = [line.split(b'#', 1)[0].strip() for line in base.splitlines()]
anchor = b'\n    location / {'
if list(filter(None, lines)) != [
    b'server {', b'include /etc/nginx/snippets/block-bots.conf;', b'listen 80;',
    b'server_name dmf.oscc.kr;', b'location / {', b'proxy_pass http://localhost:7253;', b'}', b'}'
] or base.count(anchor) != 1:
    sys.exit('예상과 다른 nginx 설정입니다. 원본을 유지합니다.')
updated = base.replace(anchor, b'\n' + routes + anchor[1:])
if original not in (base, updated):
    sys.exit('기존 대전 경로 위치를 확인해 주세요.')
path.write_bytes(updated)
PY
if cmp -s "$tmp" "$config"; then
  printf '이미 대전 경로가 설정되어 있습니다.\n'
  exit 0
fi
backup=$(mktemp "$config.before-ws.XXXXXX")
cp --preserve=all "$config" "$backup"
printf '백업을 %s에 저장했습니다.\n' "$backup"
changed=1
mv -T "$tmp" "$config"
nginx -t
reloading=1
systemctl reload nginx
changed=0
printf 'DMF 웹소켓 경로를 적용했습니다.\n'
