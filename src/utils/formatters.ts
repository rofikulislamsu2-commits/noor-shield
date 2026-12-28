const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function padTwo(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
  progressPercent: number;
}

export function getCountdown(nowMs: number, startedAt: number, expiresAt: number): CountdownParts {
  const remaining = Math.max(0, expiresAt - nowMs);
  const total = Math.max(1, expiresAt - startedAt);
  const elapsed = Math.min(total, Math.max(0, nowMs - startedAt));
  const progressPercent = Math.min(100, Math.max(0, (elapsed / total) * 100));

  const totalSec = Math.floor(remaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    expired: remaining <= 0,
    progressPercent,
  };
}

export function formatDateBn(ts: number): string {
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export function formatShortDateBn(ts: number): string {
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleDateString();
  }
}

const DEVICE_STORAGE_KEY = 'noor_shield_device_id_v1';

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const array = new Uint8Array(12);
    crypto.getRandomValues(array);
    const hex = Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('');
    const newId = `ns_${hex}`;
    localStorage.setItem(DEVICE_STORAGE_KEY, newId);
    return newId;
  } catch {
    return 'ns_session_fallback_001';
  }
}

const CHECKLIST_STORAGE_KEY = 'noor_shield_hardening_checked_v1';

export function loadCheckedHardening(): string[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveCheckedHardening(ids: string[]) {
  try {
    localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}
