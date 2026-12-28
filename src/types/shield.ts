export type TabKey = 'vault' | 'connect' | 'test' | 'guide';

export type LockMode = 'strict_irrevocable' | 'guardian_code';

export type DnsProviderId =
  | 'kahf'
  | 'cloudflare-family'
  | 'adguard-family'
  | 'cleanbrowsing-adult'
  | 'nextdns';

export interface DnsProvider {
  id: DnsProviderId;
  nameBn: string;
  nameEn: string;
  shortDescBn: string;
  androidPrivateDns: string;
  dohUrl: string;
  dotHostname: string;
  ipv4Primary: string;
  ipv4Secondary: string;
  safeSearchEnforced: boolean;
  youtubeRestricted: boolean;
  supportsCustomId?: boolean;
  officialSite: string;
  notesBn: string;
  blocklistStrengthBn: string;
}

export interface LockCheckin {
  id: string;
  timestamp: number;
  note: string;
}

export interface CommitmentRecord {
  deviceId: string;
  active: boolean;
  mode: LockMode;
  providerId: DnsProviderId;
  nextdnsId?: string;
  pledgeText: string;
  partnerName?: string;
  startedAt: number;
  expiresAt: number;
  durationMinutes: number;
  failedUnlockAttempts: number;
  lastAttemptAt?: number;
  unlockedAt?: number;
  unlockedReason?: 'expired' | 'guardian_code';
  checkins: LockCheckin[];
}

export interface DnsTestResult {
  domain: string;
  testedAt: number;
  customBlocked?: boolean;
  checks: Array<{
    providerId: string;
    providerNameBn: string;
    verdict: 'blocked' | 'safesearch' | 'allowed' | 'error';
    answers: string[];
    rcode: number;
    latencyMs: number;
    detailBn: string;
  }>;
}

export interface DnsLockConfig {
  deviceId: string;
  locked: boolean;
  providerId: DnsProviderId;
  nextdnsId?: string;
  disallowRemoval: boolean;
  requireCodeForAccess: boolean;
  partnerName?: string;
  customBlockedDomains: string[];
  lockedAt?: number;
  failedAttempts: number;
  lastAttemptAt?: number;
  unlockedAt?: number;
}

export interface HardeningItem {
  id: string;
  platform: 'all' | 'android' | 'ios';
  titleBn: string;
  descriptionBn: string;
  strengthLabelBn: string;
  stepsBn: string[];
}
