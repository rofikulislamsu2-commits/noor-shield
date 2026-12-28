import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'commitments.json');
const DNS_LOCKS_FILE = path.join(DATA_DIR, 'dns-locks.json');

app.use(express.json({ limit: '100kb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

interface StoredCheckin {
  id: string;
  timestamp: number;
  note: string;
}

interface StoredCommitment {
  deviceId: string;
  active: boolean;
  mode: 'strict_irrevocable' | 'guardian_code';
  providerId: string;
  nextdnsId?: string;
  pledgeText: string;
  partnerName?: string;
  startedAt: number;
  expiresAt: number;
  durationMinutes: number;
  codeSalt?: string;
  codeHash?: string;
  failedUnlockAttempts: number;
  lastAttemptAt?: number;
  unlockedAt?: number;
  unlockedReason?: 'expired' | 'guardian_code';
  checkins: StoredCheckin[];
}

function ensureStore(): Record<string, StoredCommitment> {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({}, null, 2), 'utf8');
    return {};
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw) as Record<string, StoredCommitment>;
  } catch {
    return {};
  }
}

function saveStore(store: Record<string, StoredCommitment>) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function sanitizePublicRecord(rec: StoredCommitment) {
  const { codeSalt: _s, codeHash: _h, ...rest } = rec;
  return rest;
}

function isValidDeviceId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(id);
}

function hashCode(code: string, salt: string): string {
  return crypto.scryptSync(code.trim().toUpperCase(), salt, 32).toString('hex');
}

function generateGuardianCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += chars[bytes[i] % chars.length];
  }
  return `NR-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isValidDomain(input: unknown): input is string {
  if (typeof input !== 'string') return false;
  const trimmed = input.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  if (!trimmed || trimmed.length > 253) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(trimmed)) return false;
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(trimmed);
}

const VALID_PROVIDERS = new Set([
  'kahf',
  'cloudflare-family',
  'adguard-family',
  'cleanbrowsing-adult',
  'nextdns',
]);

// 1. Authoritative server UTC clock (prevents device clock rollback spoofing)
app.get('/api/time', (_req, res) => {
  const now = Date.now();
  res.json({ now, iso: new Date(now).toISOString() });
});

// 2. Get commitment status
app.get('/api/commitment/status/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }

  const store = ensureStore();
  const record = store[deviceId];
  const now = Date.now();

  if (!record) {
    res.json({ now, record: null });
    return;
  }

  // Auto-complete lock if expiry time has naturally arrived
  if (record.active && now >= record.expiresAt) {
    record.active = false;
    record.unlockedAt = record.expiresAt;
    record.unlockedReason = 'expired';
    saveStore(store);
  }

  res.json({ now, record: sanitizePublicRecord(record) });
});

// 3. Activate time-lock commitment
app.post('/api/commitment/lock', (req, res) => {
  const { deviceId, durationMinutes, mode, providerId, nextdnsId, pledgeText, partnerName } = req.body ?? {};

  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }

  const store = ensureStore();
  const now = Date.now();
  const existing = store[deviceId];

  // Refuse overwriting an already-active lock before expiry!
  if (existing && existing.active && now < existing.expiresAt) {
    res.status(403).json({
      error: 'বর্তমান লক এখনো সক্রিয় রয়েছে। মেয়াদ শেষ হওয়ার আগে এটি পরিবর্তন বা বন্ধ করা যাবে না।',
      record: sanitizePublicRecord(existing),
      now,
    });
    return;
  }

  const parsedMinutes = Number(durationMinutes);
  if (!Number.isFinite(parsedMinutes) || parsedMinutes < 1 || parsedMinutes > 365 * 24 * 60) {
    res.status(400).json({ error: 'সময়কাল ১ মিনিট থেকে ৩৬৫ দিনের মধ্যে হতে হবে।' });
    return;
  }

  const safeMode: 'strict_irrevocable' | 'guardian_code' =
    mode === 'guardian_code' ? 'guardian_code' : 'strict_irrevocable';

  const safeProvider = VALID_PROVIDERS.has(providerId) ? String(providerId) : 'adguard-family';
  const safeNextDns =
    safeProvider === 'nextdns' && typeof nextdnsId === 'string' && /^[a-zA-Z0-9]{4,16}$/.test(nextdnsId.trim())
      ? nextdnsId.trim()
      : undefined;

  const safePledge =
    typeof pledgeText === 'string' && pledgeText.trim().length > 0
      ? pledgeText.trim().slice(0, 300)
      : 'আমি আল্লাহর সন্তুষ্টি ও আত্মমর্যাদার জন্য নির্ধারিত সময় পর্যন্ত সকল অশ্লীল কনটেন্ট থেকে দূরে থাকার দৃঢ় প্রতিশ্রুতি দিচ্ছি।';

  const safePartner =
    typeof partnerName === 'string' && partnerName.trim().length > 0
      ? partnerName.trim().slice(0, 80)
      : undefined;

  let oneTimeGuardianCode: string | null = null;
  let codeSalt: string | undefined;
  let codeHash: string | undefined;

  if (safeMode === 'guardian_code') {
    oneTimeGuardianCode = generateGuardianCode();
    codeSalt = crypto.randomBytes(16).toString('hex');
    codeHash = hashCode(oneTimeGuardianCode, codeSalt);
  }

  const expiresAt = now + Math.round(parsedMinutes * 60 * 1000);
  const record: StoredCommitment = {
    deviceId,
    active: true,
    mode: safeMode,
    providerId: safeProvider,
    nextdnsId: safeNextDns,
    pledgeText: safePledge,
    partnerName: safePartner,
    startedAt: now,
    expiresAt,
    durationMinutes: Math.round(parsedMinutes),
    codeSalt,
    codeHash,
    failedUnlockAttempts: 0,
    checkins: existing?.checkins?.slice(-20) ?? [],
  };

  store[deviceId] = record;
  saveStore(store);

  res.status(201).json({
    now,
    record: sanitizePublicRecord(record),
    oneTimeGuardianCode,
  });
});

// 4. Attempt early unlock (strictly enforced by server)
app.post('/api/commitment/unlock', (req, res) => {
  const { deviceId, code } = req.body ?? {};
  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }

  const store = ensureStore();
  const record = store[deviceId];
  const now = Date.now();

  if (!record || !record.active) {
    res.json({ now, unlocked: true, record: record ? sanitizePublicRecord(record) : null });
    return;
  }

  if (now >= record.expiresAt) {
    record.active = false;
    record.unlockedAt = record.expiresAt;
    record.unlockedReason = 'expired';
    saveStore(store);
    res.json({ now, unlocked: true, record: sanitizePublicRecord(record) });
    return;
  }

  // Irrevocable strict mode: NO early unlock allowed under any circumstances
  if (record.mode === 'strict_irrevocable') {
    record.failedUnlockAttempts += 1;
    record.lastAttemptAt = now;
    saveStore(store);
    res.status(403).json({
      now,
      unlocked: false,
      error: 'পূর্ণ সময় লক চালু আছে। মেয়াদ শেষ না হওয়া পর্যন্ত এটি খোলার কোনো উপায় নেই।',
      record: sanitizePublicRecord(record),
    });
    return;
  }

  // Guardian code mode: verify against salted scrypt hash
  if (typeof code !== 'string' || code.trim().length < 4 || !record.codeSalt || !record.codeHash) {
    record.failedUnlockAttempts += 1;
    record.lastAttemptAt = now;
    saveStore(store);
    res.status(403).json({
      now,
      unlocked: false,
      error: 'সঠিক গার্ডিয়ান রিকভারি কোড প্রদান করুন।',
      record: sanitizePublicRecord(record),
    });
    return;
  }

  const candidateHex = hashCode(code, record.codeSalt);
  const expectedBuf = Buffer.from(record.codeHash, 'hex');
  const candidateBuf = Buffer.from(candidateHex, 'hex');
  const matches = expectedBuf.length === candidateBuf.length && crypto.timingSafeEqual(expectedBuf, candidateBuf);

  if (!matches) {
    record.failedUnlockAttempts += 1;
    record.lastAttemptAt = now;
    saveStore(store);
    res.status(403).json({
      now,
      unlocked: false,
      error: 'ভুল গার্ডিয়ান কোড! লক অপরিবর্তিত রয়েছে।',
      record: sanitizePublicRecord(record),
    });
    return;
  }

  record.active = false;
  record.unlockedAt = now;
  record.unlockedReason = 'guardian_code';
  saveStore(store);
  res.json({ now, unlocked: true, record: sanitizePublicRecord(record) });
});

// 5. Log clean-day check-in during active commitment
app.post('/api/commitment/checkin', (req, res) => {
  const { deviceId, note } = req.body ?? {};
  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }

  const store = ensureStore();
  const record = store[deviceId];
  const now = Date.now();

  if (!record) {
    res.status(404).json({ error: 'প্রথমে একটি সুরক্ষা লক চালু করুন।' });
    return;
  }

  const cleanNote =
    typeof note === 'string' && note.trim().length > 0
      ? note.trim().slice(0, 180)
      : 'আলহামদুলিল্লাহ, আজকের দিনটি পবিত্র ও সংযতভাবে কেটেছে।';

  record.checkins.unshift({
    id: crypto.randomUUID(),
    timestamp: now,
    note: cleanNote,
  });
  record.checkins = record.checkins.slice(0, 50);
  saveStore(store);

  res.json({ now, record: sanitizePublicRecord(record) });
});

// DNS Lock persistent store (separate from commitment timer lock)
interface StoredDnsLock {
  deviceId: string;
  locked: boolean;
  providerId: string;
  nextdnsId?: string;
  disallowRemoval: boolean;
  requireCodeForAccess: boolean;
  partnerName?: string;
  customBlockedDomains: string[];
  codeSalt?: string;
  codeHash?: string;
  lockedAt?: number;
  failedAttempts: number;
  lastAttemptAt?: number;
  unlockedAt?: number;
}

function ensureDnsLockStore(): Record<string, StoredDnsLock> {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DNS_LOCKS_FILE)) {
    fs.writeFileSync(DNS_LOCKS_FILE, JSON.stringify({}, null, 2), 'utf8');
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(DNS_LOCKS_FILE, 'utf8')) as Record<string, StoredDnsLock>;
  } catch {
    return {};
  }
}

function saveDnsLockStore(store: Record<string, StoredDnsLock>) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DNS_LOCKS_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function sanitizeDnsLock(rec: StoredDnsLock) {
  const { codeSalt: _s, codeHash: _h, ...rest } = rec;
  return rest;
}

function normalizeDomain(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const cleaned = input.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0].replace(/^www\./, '');
  if (!isValidDomain(cleaned)) return null;
  return cleaned;
}

// 5b. Get DNS Lock status
app.get('/api/dns/lock/:deviceId', (req, res) => {
  const { deviceId } = req.params;
  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }
  const store = ensureDnsLockStore();
  const record = store[deviceId] ?? null;
  res.json({ now: Date.now(), config: record ? sanitizeDnsLock(record) : null });
});

// 5c. Lock DNS configuration with a one-time Guardian Code
app.post('/api/dns/lock/enable', (req, res) => {
  const {
    deviceId,
    providerId,
    nextdnsId,
    disallowRemoval,
    requireCodeForAccess,
    partnerName,
    customBlockedDomains,
  } = req.body ?? {};

  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }

  const store = ensureDnsLockStore();
  const existing = store[deviceId];
  if (existing && existing.locked) {
    res.status(403).json({
      error: 'ডিএনএস সেটিংস ইতিমধ্যে লক করা আছে। পরিবর্তন করতে বিশ্বস্ত ব্যক্তির গার্ডিয়ান কোড প্রয়োজন।',
      config: sanitizeDnsLock(existing),
    });
    return;
  }

  const safeProvider = VALID_PROVIDERS.has(providerId) ? String(providerId) : 'adguard-family';
  let safeNextDns: string | undefined;
  if (safeProvider === 'nextdns') {
    if (typeof nextdnsId !== 'string' || !/^[a-zA-Z0-9]{4,16}$/.test(nextdnsId.trim())) {
      res.status(400).json({ error: 'NextDNS লক করতে সঠিক ৪–১৬ অক্ষরের Profile ID লিখুন।' });
      return;
    }
    safeNextDns = nextdnsId.trim();
  }

  const domainList: string[] = [];
  if (Array.isArray(customBlockedDomains)) {
    for (const raw of customBlockedDomains.slice(0, 60)) {
      const normalized = normalizeDomain(raw);
      if (normalized && !domainList.includes(normalized)) {
        domainList.push(normalized);
      }
    }
  }

  const oneTimeGuardianCode = generateGuardianCode();
  const codeSalt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashCode(oneTimeGuardianCode, codeSalt);

  const safePartner =
    typeof partnerName === 'string' && partnerName.trim().length > 0
      ? partnerName.trim().slice(0, 80)
      : undefined;

  const now = Date.now();
  const record: StoredDnsLock = {
    deviceId,
    locked: true,
    providerId: safeProvider,
    nextdnsId: safeNextDns,
    disallowRemoval: disallowRemoval !== false,
    requireCodeForAccess: requireCodeForAccess === true,
    partnerName: safePartner,
    customBlockedDomains: domainList,
    codeSalt,
    codeHash,
    lockedAt: now,
    failedAttempts: existing?.failedAttempts ?? 0,
  };

  store[deviceId] = record;
  saveDnsLockStore(store);

  res.status(201).json({
    now,
    config: sanitizeDnsLock(record),
    oneTimeGuardianCode,
  });
});

// 5d. Add extra domain to locked custom blocklist (one-way hardening — cannot remove while locked!)
app.post('/api/dns/lock/add-domain', (req, res) => {
  const { deviceId, domain } = req.body ?? {};
  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }

  const normalized = normalizeDomain(domain);
  if (!normalized) {
    res.status(400).json({ error: 'সঠিক ডোমেইন নাম লিখুন (যেমন: reddit.com অথবা x.com)।' });
    return;
  }

  const store = ensureDnsLockStore();
  let record = store[deviceId];
  if (!record) {
    record = {
      deviceId,
      locked: false,
      providerId: 'adguard-family',
      disallowRemoval: true,
      requireCodeForAccess: false,
      customBlockedDomains: [],
      failedAttempts: 0,
    };
    store[deviceId] = record;
  }

  if (record.customBlockedDomains.length >= 60) {
    res.status(400).json({ error: 'সর্বোচ্চ ৬০টি কাস্টম ডোমেইন যুক্ত করা যাবে।' });
    return;
  }

  if (!record.customBlockedDomains.includes(normalized)) {
    record.customBlockedDomains.push(normalized);
    saveDnsLockStore(store);
  }

  res.json({ now: Date.now(), config: sanitizeDnsLock(record) });
});

// 5e. Remove domain (blocked with 403 if DNS lock is active!)
app.post('/api/dns/lock/remove-domain', (req, res) => {
  const { deviceId, domain } = req.body ?? {};
  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }

  const store = ensureDnsLockStore();
  const record = store[deviceId];
  if (!record) {
    res.json({ now: Date.now(), config: null });
    return;
  }

  if (record.locked) {
    res.status(403).json({
      error: 'ডিএনএস ব্লকলিস্ট লক করা আছে। কোনো সাইট মুছতে হলে আগে গার্ডিয়ান কোড দিয়ে আনলক করুন।',
      config: sanitizeDnsLock(record),
    });
    return;
  }

  const normalized = normalizeDomain(domain);
  if (normalized) {
    record.customBlockedDomains = record.customBlockedDomains.filter((d) => d !== normalized);
    saveDnsLockStore(store);
  }

  res.json({ now: Date.now(), config: sanitizeDnsLock(record) });
});

// 5f. Verify Guardian Code and unlock DNS configuration
app.post('/api/dns/lock/unlock', (req, res) => {
  const { deviceId, code } = req.body ?? {};
  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'অবৈধ ডিভাইস আইডি।' });
    return;
  }

  const store = ensureDnsLockStore();
  const record = store[deviceId];
  const now = Date.now();

  if (!record || !record.locked) {
    res.json({ now, unlocked: true, config: record ? sanitizeDnsLock(record) : null });
    return;
  }

  if (typeof code !== 'string' || code.trim().length < 4 || !record.codeSalt || !record.codeHash) {
    record.failedAttempts += 1;
    record.lastAttemptAt = now;
    saveDnsLockStore(store);
    res.status(403).json({
      now,
      unlocked: false,
      error: 'সঠিক গার্ডিয়ান কোড প্রদান করুন।',
      config: sanitizeDnsLock(record),
    });
    return;
  }

  const candidateHex = hashCode(code, record.codeSalt);
  const expectedBuf = Buffer.from(record.codeHash, 'hex');
  const candidateBuf = Buffer.from(candidateHex, 'hex');
  const matches = expectedBuf.length === candidateBuf.length && crypto.timingSafeEqual(expectedBuf, candidateBuf);

  if (!matches) {
    record.failedAttempts += 1;
    record.lastAttemptAt = now;
    saveDnsLockStore(store);
    res.status(403).json({
      now,
      unlocked: false,
      error: 'ভুল গার্ডিয়ান কোড! ডিএনএস এখনো সম্পূর্ণ লক রয়েছে।',
      config: sanitizeDnsLock(record),
    });
    return;
  }

  record.locked = false;
  record.unlockedAt = now;
  record.requireCodeForAccess = false;
  delete record.codeSalt;
  delete record.codeHash;
  saveDnsLockStore(store);

  res.json({ now, unlocked: true, config: sanitizeDnsLock(record) });
});

// 6. Generate real Apple iOS/macOS Encrypted DNS Configuration Profile (.mobileconfig)
app.post('/api/dns/profile', (req, res) => {
  const { deviceId, providerId, nextdnsId, disallowRemoval } = req.body ?? {};

  // Server-side enforcement: if this device has an active DNS Lock, force its locked provider & removal lock!
  const lockStore = ensureDnsLockStore();
  const activeLock = isValidDeviceId(deviceId) ? lockStore[deviceId] : undefined;
  const effectiveProvider =
    activeLock && activeLock.locked ? activeLock.providerId : String(providerId ?? 'adguard-family');
  const effectiveNextDns =
    activeLock && activeLock.locked ? activeLock.nextdnsId : nextdnsId;
  const enforcedRemovalLock = activeLock && activeLock.locked ? true : disallowRemoval === true;

  const safeProvider = VALID_PROVIDERS.has(effectiveProvider) ? effectiveProvider : 'adguard-family';
  let displayName = 'AdGuard Family DNS';
  let dohUrl = 'https://family.adguard-dns.com/dns-query';
  let serverAddresses = ['94.140.14.15', '94.140.15.16'];

  if (safeProvider === 'kahf') {
    displayName = 'Kahf Guard Adult Filter';
    dohUrl = 'https://adult.kahfguard.com/dns-query';
    serverAddresses = ['94.140.14.15', '94.140.15.16'];
  } else if (safeProvider === 'cloudflare-family') {
    displayName = 'Cloudflare Family DNS';
    dohUrl = 'https://family.cloudflare-dns.com/dns-query';
    serverAddresses = ['1.1.1.3', '1.0.0.3'];
  } else if (safeProvider === 'cleanbrowsing-adult') {
    displayName = 'CleanBrowsing Adult Filter';
    dohUrl = 'https://doh.cleanbrowsing.org/doh/adult-filter/';
    serverAddresses = ['185.228.168.10', '185.228.169.11'];
  } else if (safeProvider === 'nextdns') {
    if (typeof effectiveNextDns !== 'string' || !/^[a-zA-Z0-9]{4,16}$/.test(effectiveNextDns.trim())) {
      res.status(400).json({ error: 'সঠিক NextDNS Profile ID দিন (৪-১৬ অক্ষর/সংখ্যা)।' });
      return;
    }
    const cleanId = effectiveNextDns.trim();
    displayName = `NextDNS (${cleanId})`;
    dohUrl = `https://dns.nextdns.io/${cleanId}`;
    serverAddresses = ['45.90.28.0', '45.90.30.0'];
  }

  const rootUuid = crypto.randomUUID().toUpperCase();
  const dnsUuid = crypto.randomUUID().toUpperCase();
  const removalLock = enforcedRemovalLock;

  const addrXml = serverAddresses.map((ip) => `          <string>${escapeXml(ip)}</string>`).join('\n');

  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>DNSSettings</key>
      <dict>
        <key>DNSProtocol</key>
        <string>HTTPS</string>
        <key>ServerAddresses</key>
        <array>
${addrXml}
        </array>
        <key>ServerURL</key>
        <string>${escapeXml(dohUrl)}</string>
      </dict>
      <key>OnDemandRules</key>
      <array>
        <dict>
          <key>Action</key>
          <string>Connect</string>
        </dict>
      </array>
      <key>PayloadDescription</key>
      <string>Enforces encrypted family-safe DNS filtering (${escapeXml(displayName)}) across Wi-Fi and cellular networks.</string>
      <key>PayloadDisplayName</key>
      <string>Noor Shield — ${escapeXml(displayName)}</string>
      <key>PayloadIdentifier</key>
      <string>org.noorshield.dns.${escapeXml(safeProvider)}</string>
      <key>PayloadType</key>
      <string>com.apple.dnsSettings.managed</string>
      <key>PayloadUUID</key>
      <string>${dnsUuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>নূর শিল্ড অশ্লীলতা প্রতিরোধ ও নিরাপদ ডিএনএস প্রোফাইল (${escapeXml(displayName)})।</string>
  <key>PayloadDisplayName</key>
  <string>Noor Shield DNS (${escapeXml(displayName)})</string>
  <key>PayloadIdentifier</key>
  <string>org.noorshield.profile.${escapeXml(safeProvider)}</string>
  <key>PayloadRemovalDisallowed</key>
  <${removalLock ? 'true' : 'false'}/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${rootUuid}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;

  res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="noor-shield-${safeProvider}.mobileconfig"`);
  res.send(plist);
});

// 7. Download starter SafeSearch hosts file for routers / desktop (+ custom locked blocklist)
app.get('/api/dns/hosts', (req, res) => {
  const deviceId = typeof req.query.deviceId === 'string' ? req.query.deviceId : '';
  const lockStore = ensureDnsLockStore();
  const activeLock = isValidDeviceId(deviceId) ? lockStore[deviceId] : undefined;
  const customDomains = activeLock?.customBlockedDomains ?? [];

  const customBlockLines =
    customDomains.length > 0
      ? `\n# Noor Shield Personal Blocked Domains (Locked)\n${customDomains
          .map((d) => `0.0.0.0 ${d}\n0.0.0.0 www.${d}`)
          .join('\n')}\n`
      : '';

  const content = `# Noor Shield SafeSearch Enforcement Hosts File
# Add these lines to your computer's hosts file or router custom DNS rules
# to force SafeSearch & Restricted Mode across search engines and YouTube.

# Google SafeSearch (forcesafesearch.google.com)
216.239.38.120 www.google.com
216.239.38.120 google.com
216.239.38.120 www.google.com.bd
216.239.38.120 google.com.bd

# YouTube Strict Restricted Mode (restrict.youtube.com)
216.239.38.119 www.youtube.com
216.239.38.119 m.youtube.com
216.239.38.119 youtube.com
216.239.38.119 youtubei.googleapis.com
216.239.38.119 youtube.googleapis.com

# Bing Strict SafeSearch (strict.bing.com)
204.79.197.220 www.bing.com
204.79.197.220 bing.com

# DuckDuckGo SafeSearch (safe.duckduckgo.com)
52.142.124.215 duckduckgo.com
52.142.124.215 www.duckduckgo.com
${customBlockLines}
# Recommended Upstream Family DNS Servers:
# AdGuard Family DNS:      94.140.14.15  /  94.140.15.16
# Cloudflare for Families: 1.1.1.3       /  1.0.0.3
# CleanBrowsing Adult:     185.228.168.10 / 185.228.169.11
`;

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="noor-shield-safesearch-hosts.txt"');
  res.send(content);
});

// 8. Live real DNS-over-HTTPS filter verification
interface DohAnswer {
  name?: string;
  type?: number;
  data?: string;
}
interface DohResponse {
  Status?: number;
  Answer?: DohAnswer[];
}

async function queryDoh(
  endpoint: string,
  domain: string,
  acceptHeader = 'application/dns-json'
): Promise<{ status: number; answers: string[]; latencyMs: number }> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `${endpoint}?name=${encodeURIComponent(domain)}&type=A`;
    const resp = await fetch(url, {
      headers: { Accept: acceptHeader },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as DohResponse;
    const answers = Array.isArray(data.Answer)
      ? data.Answer.map((a) => String(a.data ?? '')).filter(Boolean)
      : [];
    return {
      status: typeof data.Status === 'number' ? data.Status : 0,
      answers,
      latencyMs: Date.now() - start,
    };
  } finally {
    clearTimeout(timer);
  }
}

function classifyDnsAnswer(
  domain: string,
  rcode: number,
  answers: string[]
): { verdict: 'blocked' | 'safesearch' | 'allowed'; detailBn: string } {
  const lowerAnswers = answers.map((a) => a.toLowerCase());
  const isZeroIp = lowerAnswers.some(
    (a) => a === '0.0.0.0' || a === '::' || a === '::0' || a.startsWith('94.140.14.33') || a.startsWith('94.140.14.35')
  );
  if (rcode === 3 || isZeroIp || lowerAnswers.length === 0) {
    return {
      verdict: 'blocked',
      detailBn: 'ডোমেইনটি এই ফ্যামিলি ডিএনএস ফিল্টারে সরাসরি ব্লক করা হয়েছে।',
    };
  }

  const safeSearchMatch = lowerAnswers.some(
    (a) =>
      a.includes('forcesafesearch.google.com') ||
      a.includes('restrict.youtube.com') ||
      a.includes('restrictmoderate.youtube.com') ||
      a.includes('strict.bing.com') ||
      a.includes('safe.duckduckgo.com') ||
      a === '216.239.38.120' ||
      a === '216.239.38.119' ||
      a === '204.79.197.220'
  );

  if (safeSearchMatch) {
    return {
      verdict: 'safesearch',
      detailBn: `${domain} চালু আছে, তবে কঠোর SafeSearch / Restricted Mode জোরপূর্বক প্রয়োগ করা হয়েছে।`,
    };
  }

  return {
    verdict: 'allowed',
    detailBn: 'ডোমেইনটি নিরাপদ বা স্বাভাবিক হিসেবে রেজলভ হয়েছে।',
  };
}

app.post('/api/dns/test', async (req, res) => {
  const rawInput = req.body?.domain;
  const deviceId = req.body?.deviceId;
  if (!isValidDomain(rawInput)) {
    res.status(400).json({ error: 'সঠিক ডোমেইন নাম লিখুন (যেমন: pornhub.com অথবা www.google.com)।' });
    return;
  }

  const domain = rawInput.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  const bareDomain = domain.replace(/^www\./, '');

  const lockStore = ensureDnsLockStore();
  const activeLock = isValidDeviceId(deviceId) ? lockStore[deviceId] : undefined;
  const isCustomBlocked = Boolean(
    activeLock?.customBlockedDomains?.some((d) => bareDomain === d || bareDomain.endsWith(`.${d}`))
  );

  const resolvers = [
    {
      providerId: 'adguard-family',
      providerNameBn: 'অ্যাডগার্ড ফ্যামিলি ডিএনএস',
      endpoint: 'https://family.adguard-dns.com/resolve',
    },
    {
      providerId: 'cloudflare-family',
      providerNameBn: 'ক্লাউডফ্লেয়ার ফ্যামিলি (1.1.1.3)',
      endpoint: 'https://family.cloudflare-dns.com/dns-query',
    },
  ];

  const checks = await Promise.all(
    resolvers.map(async (r) => {
      try {
        const result = await queryDoh(r.endpoint, domain);
        const classification = classifyDnsAnswer(domain, result.status, result.answers);
        return {
          providerId: r.providerId,
          providerNameBn: r.providerNameBn,
          verdict: classification.verdict,
          answers: result.answers.slice(0, 4),
          rcode: result.status,
          latencyMs: result.latencyMs,
          detailBn: classification.detailBn,
        };
      } catch {
        return {
          providerId: r.providerId,
          providerNameBn: r.providerNameBn,
          verdict: 'error' as const,
          answers: [],
          rcode: -1,
          latencyMs: 0,
          detailBn: 'এই মুহূর্তে ডিএনএস সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।',
        };
      }
    })
  );

  if (isCustomBlocked) {
    checks.unshift({
      providerId: 'noor-shield-custom',
      providerNameBn: 'নূর শিল্ড কাস্টম লকড ব্লকলিস্ট',
      verdict: 'blocked',
      answers: ['0.0.0.0'],
      rcode: 3,
      latencyMs: 1,
      detailBn: 'এই ডোমেইনটি আপনার অ্যাপের গার্ডিয়ান-লকড ব্লকলিস্টে স্থায়ীভাবে ব্লক করা রয়েছে।',
    });
  }

  res.json({
    domain,
    testedAt: Date.now(),
    customBlocked: isCustomBlocked,
    checks,
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Noor Shield server listening on http://localhost:${PORT}`);
  });
}

startServer();
