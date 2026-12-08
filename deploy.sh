#!/usr/bin/env bash
# Deploy /root/smm → CT 161 (Proxmox 10.0.32.36), host smm.tristan.center.
# .env produksi tidak pernah ditimpa bila sudah ada di server.
set -euo pipefail

SRC="${1:-/root/smm}"
SSH_KEY="$HOME/.ssh/id_ed25519_pve"
PVE="root@10.0.32.36"
CT=161
TGZ="/tmp/opencode/smm-deploy.tgz"

echo "==> paket kode (tanpa .env / data / node_modules / .git)"
tar -czf "$TGZ" \
  --exclude='./.env' --exclude='./.env.local' \
  --exclude='./data' --exclude='./node_modules' --exclude='./.git' \
  -C "$SRC" .

echo "==> kirim ke Proxmox & ekstrak di CT $CT"
scp -q -i "$SSH_KEY" -o StrictHostKeyChecking=no "$TGZ" "$PVE:/tmp/smm-deploy.tgz"
ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "$PVE" \
  "pct push $CT /tmp/smm-deploy.tgz /tmp/smm-deploy.tgz && \
   pct exec $CT -- bash -c 'mkdir -p /opt/smm && cd /opt/smm && tar -xzf /tmp/smm-deploy.tgz'"

echo "==> sinkron .env produksi + install dependensi"
scp -q -i "$SSH_KEY" -o StrictHostKeyChecking=no "$SRC/.env" "$PVE:/tmp/smm.env"
ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "$PVE" \
  "pct push $CT /tmp/smm.env /opt/smm/.env.prod && \
   pct exec $CT -- bash -c '[ -f /opt/smm/.env ] || cp /opt/smm/.env.prod /opt/smm/.env; rm -f /opt/smm/.env.prod; cd /opt/smm && /root/.bun/bin/bun install --silent'"

echo "==> restart service & health check"
ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "$PVE" \
  "pct exec $CT -- bash -c 'systemctl restart smm && sleep 4 && systemctl is-active smm && curl -s localhost:3000/health'"
echo "==> selesai"
