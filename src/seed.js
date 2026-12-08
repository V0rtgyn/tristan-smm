import { db, now, getSetting, setSetting } from './db.js';
import { CONFIG, createUser, userByEmail } from './lib.js';
import * as fyp from './fyp.js';

const DEFAULT_SERVICES = [
  ['instagram', 'Instagram Followers', 'Instagram Followers — Real, Max 100K', 23961, 100, 100000, 1],
  ['instagram', 'Instagram Likes', 'Instagram Likes — Instant, Max 50K', 1500, 10, 50000, 0],
  ['instagram', 'Instagram Views', 'Instagram Views — Instant, Max 1M', 500, 100, 1000000, 0],
  ['instagram', 'Instagram Comments', 'Instagram Comments — Custom', 15000, 10, 5000, 0],
  ['tiktok', 'TikTok Followers', 'TikTok Followers — HQ, Max 1M', 23608, 10, 1000000, 0],
  ['tiktok', 'TikTok Likes', 'TikTok Likes — Instant, Max 100K', 800, 10, 100000, 0],
  ['tiktok', 'TikTok Views', 'TikTok Views — Instant, Max 10M', 120, 100, 10000000, 0],
  ['tiktok', 'TikTok Shares', 'TikTok Shares — Fast, Max 50K', 1000, 10, 50000, 0],
  ['youtube', 'YouTube Views', 'YouTube Views — High Retention', 8000, 100, 1000000, 0],
  ['youtube', 'YouTube Subscribers', 'YouTube Subscribers — Real', 35000, 50, 50000, 0],
  ['youtube', 'YouTube Likes', 'YouTube Likes — Instant', 3000, 10, 100000, 0],
  ['youtube', 'YouTube Shorts', 'YouTube Shorts Views — Instant', 2500, 100, 1000000, 0],
  ['facebook', 'Facebook Page Likes', 'Facebook Page Likes — Real', 12000, 100, 100000, 0],
  ['facebook', 'Facebook Post Reactions', 'Facebook Post Reactions — Instant', 2000, 10, 50000, 0],
  ['twitter', 'X Followers', 'X (Twitter) Followers — HQ', 15000, 100, 50000, 0],
  ['twitter', 'X Likes', 'X (Twitter) Likes — Instant', 1200, 10, 20000, 0],
  ['telegram', 'Telegram Members', 'Telegram Members — Real', 6000, 100, 100000, 0],
  ['telegram', 'Telegram Views', 'Telegram Post Views — Instant', 300, 100, 1000000, 0],
  ['shopee', 'Shopee Live Viewers', 'Shopee Live Viewers — Instant', 8000, 10, 50000, 0],
  ['threads', 'Threads Followers', 'Threads Followers — Fast', 9000, 10, 50000, 0],
  ['whatsapp', 'WhatsApp Channel Members', 'WhatsApp Channel Members — Real', 5500, 100, 50000, 0],
];

export async function seed() {
  // Administrator
  if (!userByEmail(CONFIG.admin.email)) {
    const admin = await createUser({
      name: CONFIG.admin.name, email: CONFIG.admin.email,
      phone: CONFIG.admin.phone, password: CONFIG.admin.password, role: 'admin',
    });
    console.log(`[seed] admin dibuat: ${admin.email}`);
  }

  // Katalog contoh hanya bila FYP tidak aktif (mode demo tanpa API).
  // Saat FYP aktif, job sinkronisasi mengisi katalog asli.
  const count = db.query('SELECT COUNT(*) n FROM services').get().n;
  if (count === 0 && !fyp.isEnabled()) {
    const markup = CONFIG.economy.defaultMarkupPct;
    const ins = db.query(`INSERT INTO services (fyp_id, name, type, category, platform, rate, markup_pct, min, max, refill, cancel, dripfeed, active, sort, updated_at)
      VALUES (?, ?, 'Default', ?, ?, ?, ?, ?, ?, ?, 1, 0, 1, 0, ?)`);
    let fid = 900000;
    for (const [platform, category, name, rate, min, max, refill] of DEFAULT_SERVICES) {
      ins.run(fid++, name, category, platform, rate, markup, min, max, refill, now());
    }
    console.log(`[seed] ${DEFAULT_SERVICES.length} layanan contoh dibuat (placeholder FYP id)`);
  }

  if (!getSetting('default_markup_pct')) setSetting('default_markup_pct', String(CONFIG.economy.defaultMarkupPct));
  if (!getSetting('seeded_at')) setSetting('seeded_at', String(now()));
}
