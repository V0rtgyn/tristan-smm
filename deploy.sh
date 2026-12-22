#!/usr/bin/env bash
# Deploy /root/smm → CT 161 (Proxmox 10.0.32.36), host smm.tristan.center.
# .env produksi tidak pernah ditimpa bila sudah ada di server.
set -euo pipefail

SRC="${1:-/root/smm}"
SSH_KEY="$HOME/.ssh/id_ed25519_deploy_pve"
PVE="root@10.0.32.36"
CT=161
TGZ="/tmp/opencode/smm-deploy.tgz"

echo "==> pra-cek (instalasi produksi wajib lockfile)"
[ -f "$SRC/bun.lock" ] || { echo "!! bun.lock tidak ada di $SRC" >&2; exit 1; }

echo "==> paket kode (tanpa .env / data / node_modules / .git)"
tar -czf "$TGZ" \
  --exclude='./.env' --exclude='./.env.local' \
  --exclude='./data' --exclude='./node_modules' --exclude='./.git' \
  -C "$SRC" .

echo "==> kirim ke Proxmox & ekstrak di CT $CT"
scp -q -i "$SSH_KEY" -o StrictHostKeyChecking=yes -o BatchMode=yes "$TGZ" "$PVE:/tmp/smm-deploy.tgz"
ssh -i "$SSH_KEY" -o StrictHostKeyChecking=yes -o BatchMode=yes "$PVE" \
  "pct push $CT /tmp/smm-deploy.tgz /tmp/smm-deploy.tgz && \
   pct exec $CT -- bash -c 'mkdir -p /opt/smm && cd /opt/smm && tar -xzf /tmp/smm-deploy.tgz && rm -f /tmp/smm-deploy.tgz && chown -R smm:smm /opt/smm && chmod 600 /opt/smm/.env && chmod 700 /opt/smm/data'"

echo "==> sinkron .env produksi + install dependensi"
# .env dikirim lewat stdin SSH -> pct exec, tidak pernah ditulis ke /tmp host/CT.
if [ -f "$SRC/.env" ]; then
  ssh -i "$SSH_KEY" -o StrictHostKeyChecking=yes -o BatchMode=yes "$PVE" \
    "pct exec $CT -- bash -c 'umask 077; cat > /opt/smm/.env.prod && chmod 600 /opt/smm/.env.prod'" < "$SRC/.env"
  ssh -i "$SSH_KEY" -o StrictHostKeyChecking=yes -o BatchMode=yes "$PVE" \
    "pct exec $CT -- bash -c '[ -f /opt/smm/.env ] || mv /opt/smm/.env.prod /opt/smm/.env; rm -f /opt/smm/.env.prod'"
else
  echo "    .env tidak ada di sumber rilis — .env produksi yang terpasang dipertahankan"
fi
ssh -i "$SSH_KEY" -o StrictHostKeyChecking=yes -o BatchMode=yes "$PVE" \
  "pct exec $CT -- bash -c 'cd /opt/smm && /usr/local/bin/bun install --frozen-lockfile --production'"

echo "==> restart service & health check"
ssh -i "$SSH_KEY" -o StrictHostKeyChecking=yes -o BatchMode=yes "$PVE" \
  "pct exec $CT -- bash -c 'systemctl restart smm && sleep 4 && systemctl is-active smm && curl -s localhost:3000/health'"
echo "==> selesai"
