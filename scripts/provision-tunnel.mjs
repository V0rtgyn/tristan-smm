#!/usr/bin/env node
/**
 * Membuat tunnel Cloudflare untuk smm.tristan.center dan menulis metadata
 * ke /root/smm-tunnel.json. Aman dijalankan ulang (idempoten).
 */
import fs from 'node:fs';

const ENV_FILE = process.env.CF_ENV_FILE || '/root/mailserver/.cf.env';
const DOMAIN = process.env.SMM_DOMAIN || 'smm.tristan.center';
const SERVICE = process.env.SMM_SERVICE || 'http://10.0.32.87:3000';
const TUNNEL_NAME = process.env.SMM_TUNNEL_NAME || 'smm-tristan-center';
const ZONE_ID = process.env.SMM_ZONE_ID || 'df16ec9b32595063ae3b87ec48f04eb2';
const OUT = process.env.SMM_TUNNEL_OUT || '/root/smm-tunnel.json';

const cf = Object.fromEntries(
  fs.readFileSync(ENV_FILE, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  }),
);
if (!cf.CF_API_TOKEN || !cf.CF_ACCOUNT_ID) throw new Error('CF_API_TOKEN / CF_ACCOUNT_ID tidak ditemukan');
const BASE = 'https://api.cloudflare.com/client/v4';

async function api(method, endpoint, body) {
  const res = await fetch(BASE + endpoint, {
    method,
    headers: { Authorization: `Bearer ${cf.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(`Cloudflare ${method} ${endpoint} gagal: HTTP ${res.status} ${JSON.stringify(json?.errors || json).slice(0, 500)}`);
  }
  return json.result;
}

const zone = await api('GET', `/zones/${ZONE_ID}`);
if (zone.name !== 'tristan.center') throw new Error(`Zone tidak sesuai: ${zone.name}`);

const tunnels = await api('GET', `/accounts/${cf.CF_ACCOUNT_ID}/cfd_tunnel?is_deleted=false&per_page=100`);
let tunnel = tunnels.find((t) => t.name === TUNNEL_NAME);
if (!tunnel) {
  tunnel = await api('POST', `/accounts/${cf.CF_ACCOUNT_ID}/cfd_tunnel`, {
    name: TUNNEL_NAME,
    config_src: 'cloudflare',
  });
  console.log(`tunnel dibuat: ${tunnel.id}`);
} else {
  console.log(`tunnel ditemukan: ${tunnel.id} (${tunnel.status})`);
}

const config = {
  config: {
    ingress: [
      { hostname: DOMAIN, service: SERVICE },
      { service: 'http_status:404' },
    ],
    'warp-routing': { enabled: false },
  },
};
await api('PUT', `/accounts/${cf.CF_ACCOUNT_ID}/cfd_tunnel/${tunnel.id}/configurations`, config);
console.log(`ingress: ${DOMAIN} -> ${SERVICE}`);

let token = tunnel.token;
if (!token) token = await api('GET', `/accounts/${cf.CF_ACCOUNT_ID}/cfd_tunnel/${tunnel.id}/token`);
if (!token) throw new Error('Token tunnel tidak tersedia');

const records = await api('GET', `/zones/${ZONE_ID}/dns_records?per_page=100&name=${encodeURIComponent(DOMAIN)}`);
const existing = records.find((r) => r.name === DOMAIN);
const recordBody = {
  type: 'CNAME',
  name: DOMAIN,
  content: `${tunnel.id}.cfargotunnel.com`,
  proxied: true,
  ttl: 1,
  comment: 'Tristan SMM tunnel',
};
let dnsRecordId;
if (existing) {
  const updated = await api('PUT', `/zones/${ZONE_ID}/dns_records/${existing.id}`, recordBody);
  dnsRecordId = updated.id;
  console.log(`DNS diperbarui: ${DOMAIN} -> ${tunnel.id}.cfargotunnel.com`);
} else {
  const created = await api('POST', `/zones/${ZONE_ID}/dns_records`, recordBody);
  dnsRecordId = created.id;
  console.log(`DNS dibuat: ${DOMAIN} -> ${tunnel.id}.cfargotunnel.com`);
}

fs.writeFileSync(OUT, JSON.stringify({
  domain: DOMAIN,
  service: SERVICE,
  zone_id: ZONE_ID,
  tunnel_id: tunnel.id,
  tunnel_name: TUNNEL_NAME,
  tunnel_token: token,
  dns_record_id: dnsRecordId,
}, null, 2) + '\n', { mode: 0o600 });
console.log(`metadata: ${OUT}`);
