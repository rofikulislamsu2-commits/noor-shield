import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  Shield,
  Wifi,
  AlertCircle,
  Lock,
  KeyRound,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { DnsLockConfig, DnsProviderId } from '../types/shield';
import { DNS_PROVIDERS } from '../data/dnsProviders';
import { formatShortDateBn, toBnDigits } from '../utils/formatters';

const MOBILE_IMG = '/src/assets/images/mobile_guard_setup_1798464298793.jpg';

type PlatformTab = 'android' | 'ios' | 'router';

interface ConnectViewProps {
  deviceId: string;
  dnsConfig: DnsLockConfig | null;
  onRefreshDnsConfig: () => Promise<void>;
}

export function ConnectView({ deviceId, dnsConfig, onRefreshDnsConfig }: ConnectViewProps) {
  const isLocked = Boolean(dnsConfig?.locked);
  const [selectedId, setSelectedId] = useState<DnsProviderId>(dnsConfig?.providerId ?? 'adguard-family');
  const [nextdnsId, setNextdnsId] = useState(dnsConfig?.nextdnsId ?? '');
  const [platform, setPlatform] = useState<PlatformTab>(() => {
    if (typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)) {
      return 'ios';
    }
    return 'android';
  });
  const [disallowRemoval, setDisallowRemoval] = useState(true);
  const [requireCodeForAccess, setRequireCodeForAccess] = useState(true);
  const [partnerName, setPartnerName] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  // Custom blocklist draft (before lock or one-way add while locked)
  const [domainDraft, setDomainDraft] = useState('');
  const [localDomains, setLocalDomains] = useState<string[]>(dnsConfig?.customBlockedDomains ?? []);
  const [domainError, setDomainError] = useState('');
  const [domainBusy, setDomainBusy] = useState(false);

  // Lock & Unlock state
  const [lockBusy, setLockBusy] = useState(false);
  const [lockError, setLockError] = useState('');
  const [revealedCode, setRevealedCode] = useState<string | null>(null);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockFeedback, setUnlockFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (dnsConfig) {
      if (dnsConfig.locked) {
        setSelectedId(dnsConfig.providerId);
        setNextdnsId(dnsConfig.nextdnsId ?? '');
        setDisallowRemoval(true);
      }
      setLocalDomains(dnsConfig.customBlockedDomains ?? []);
    }
  }, [dnsConfig]);

  const effectiveProviderId: DnsProviderId = isLocked && dnsConfig ? dnsConfig.providerId : selectedId;
  const effectiveNextDnsId: string = isLocked && dnsConfig ? (dnsConfig.nextdnsId ?? '') : nextdnsId;

  const provider = useMemo(
    () => DNS_PROVIDERS.find((p) => p.id === effectiveProviderId) ?? DNS_PROVIDERS[2],
    [effectiveProviderId]
  );

  const resolvedPrivateDns = useMemo(() => {
    if (provider.id === 'nextdns') {
      const clean = effectiveNextDnsId.trim() || 'YOUR-ID';
      return `${clean}.dns.nextdns.io`;
    }
    return provider.androidPrivateDns;
  }, [provider, effectiveNextDnsId]);

  const resolvedDohUrl = useMemo(() => {
    if (provider.id === 'nextdns') {
      const clean = effectiveNextDnsId.trim() || 'YOUR-ID';
      return `https://dns.nextdns.io/${clean}`;
    }
    return provider.dohUrl;
  }, [provider, effectiveNextDnsId]);

  const adbCommand = 'adb shell dpm set-device-owner <your.locker.package>/.DeviceAdminReceiver';

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setDomainError('');
    const raw = domainDraft.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0].replace(/^www\./, '');
    if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(raw)) {
      setDomainError('সঠিক ডোমেইন নাম লিখুন (যেমন: reddit.com অথবা x.com)।');
      return;
    }

    setDomainBusy(true);
    try {
      const resp = await fetch('/api/dns/lock/add-domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, domain: raw }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setDomainError(data.error ?? 'ডোমেইন যুক্ত করা যায়নি।');
        return;
      }
      setDomainDraft('');
      setLocalDomains(data.config?.customBlockedDomains ?? []);
      await onRefreshDnsConfig();
    } catch {
      setDomainError('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
    } finally {
      setDomainBusy(false);
    }
  };

  const handleRemoveDomain = async (domain: string) => {
    if (isLocked) {
      setDomainError('ব্লকলিস্ট লক করা আছে। কোনো সাইট মুছতে হলে আগে গার্ডিয়ান কোড দিয়ে আনলক করুন।');
      return;
    }
    setDomainError('');
    try {
      const resp = await fetch('/api/dns/lock/remove-domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, domain }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setDomainError(data.error ?? 'ডোমেইন মোছা যায়নি।');
        return;
      }
      setLocalDomains(data.config?.customBlockedDomains ?? []);
      await onRefreshDnsConfig();
    } catch {
      setDomainError('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
    }
  };

  const handleEnableDnsLock = async () => {
    setLockError('');
    if (selectedId === 'nextdns' && !/^[a-zA-Z0-9]{4,16}$/.test(nextdnsId.trim())) {
      setLockError('NextDNS লক করতে সঠিক ৪–১৬ অক্ষরের Profile ID লিখুন।');
      return;
    }

    setLockBusy(true);
    try {
      const resp = await fetch('/api/dns/lock/enable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId,
          providerId: selectedId,
          nextdnsId: selectedId === 'nextdns' ? nextdnsId.trim() : undefined,
          disallowRemoval: true,
          requireCodeForAccess,
          partnerName: partnerName.trim() || undefined,
          customBlockedDomains: localDomains,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setLockError(data.error ?? 'ডিএনএস লক চালু করা যায়নি।');
        return;
      }
      setRevealedCode(data.oneTimeGuardianCode ?? null);
      setUnlockFeedback(null);
      await onRefreshDnsConfig();
    } catch {
      setLockError('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
    } finally {
      setLockBusy(false);
    }
  };

  const handleUnlockDns = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockFeedback(null);
    if (!unlockInput.trim()) {
      setUnlockFeedback({ type: 'error', text: 'বিশ্বস্ত ব্যক্তির কাছ থেকে প্রাপ্ত কোডটি লিখুন।' });
      return;
    }

    setUnlockBusy(true);
    try {
      const resp = await fetch('/api/dns/lock/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, code: unlockInput.trim() }),
      });
      const data = await resp.json();
      await onRefreshDnsConfig();
      if (!resp.ok || !data.unlocked) {
        setUnlockFeedback({
          type: 'error',
          text: data.error ?? 'ভুল গার্ডিয়ান কোড! ডিএনএস এখনো লক রয়েছে।',
        });
        return;
      }
      setUnlockInput('');
      setUnlockFeedback({
        type: 'success',
        text: 'গার্ডিয়ান কোড মিলেছে — এখন ডিএনএস সেটিংস পরিবর্তন করতে পারবেন।',
      });
    } catch {
      setUnlockFeedback({ type: 'error', text: 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।' });
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleDownloadMobileconfig = async () => {
    setDownloadError('');
    if (provider.id === 'nextdns' && !/^[a-zA-Z0-9]{4,16}$/.test(effectiveNextDnsId.trim())) {
      setDownloadError('প্রোফাইল ডাউনলোড করতে সঠিক ৪–১৬ অক্ষরের NextDNS Profile ID লিখুন।');
      return;
    }

    setDownloading(true);
    try {
      const resp = await fetch('/api/dns/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId,
          providerId: provider.id,
          nextdnsId: provider.id === 'nextdns' ? effectiveNextDnsId.trim() : undefined,
          disallowRemoval: isLocked ? true : disallowRemoval,
        }),
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({ error: 'প্রোফাইল তৈরি করা যায়নি।' }));
        setDownloadError(data.error ?? 'প্রোফাইল তৈরি করা যায়নি।');
        return;
      }

      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `noor-shield-${provider.id}.mobileconfig`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
    } finally {
      setDownloading(false);
    }
  };

  const shareMessage = revealedCode
    ? `আমার নূর শিল্ড ডিএনএস সুরক্ষা লক করা হয়েছে। এই কোডটি নিরাপদে নিজের কাছে রাখুন—আমার অনুরোধে জরুরি প্রয়োজন ছাড়া দেবেন না:\nগার্ডিয়ান কোড: ${revealedCode}`
    : '';

  const showStrictGate = Boolean(isLocked && dnsConfig?.requireCodeForAccess);

  return (
    <div className="space-y-8">
      {/* Intro Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-medium text-[#0F6A52]">গার্ডিয়ান কোড লকড ডিএনএস কেন্দ্র</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0E1F1A] leading-tight">
            ডিএনএস ও ব্লকলিস্টকে বিশ্বস্ত ব্যক্তির গোপন কোডে লক করুন
          </h1>
          <p className="text-[15px] text-[#4A5D57] leading-relaxed">
            আপনি এই অ্যাপের ভেতরেই আপনার পছন্দের ফ্যামিলি ডিএনএস ও কাস্টম ব্লকলিস্ট লক করে দিতে
            পারবেন। লক চালু হলে একটি এককালীন কোড তৈরি হবে—সেটি অন্য কাউকে দিয়ে দিলে ওই ব্যক্তি কোড না
            দেওয়া পর্যন্ত আপনি নিজেও ডিএনএস পরিবর্তন, ব্লকলিস্ট মোছা বা প্রোফাইল আনলক করতে পারবেন না।
          </p>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] rounded-2xl overflow-hidden border border-[#E1E7E4] bg-[#E8ECEA]">
          {!imgFailed ? (
            <img
              src={MOBILE_IMG}
              alt="পরিষ্কার পাথরের ওপর রাখা স্মার্টফোন"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#DCE5E1] to-[#C2D1CB]" />
          )}
        </div>
      </section>

      {/* Server-Enforced Guardian DNS Lock Card */}
      <section
        className={`rounded-2xl border p-6 sm:p-8 space-y-6 ${
          isLocked
            ? 'bg-[#0E1F1A] text-white border-[#0E1F1A]'
            : 'bg-white text-[#0E1F1A] border-[#E1E7E4]'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2.5">
              {isLocked ? (
                <Lock className="w-5 h-5 text-[#6EE7B7] shrink-0" />
              ) : (
                <KeyRound className="w-5 h-5 text-[#0F6A52] shrink-0" />
              )}
              <h2 className="text-lg sm:text-xl font-semibold">
                {isLocked
                  ? 'অ্যাপের ভেতরের DNS লক চালু আছে'
                  : 'অ্যাপের ভেতরেই ডিএনএস লক চালু করুন'}
              </h2>
            </div>
            <p className={`text-sm leading-relaxed ${isLocked ? 'text-white/85' : 'text-[#4A5D57]'}`}>
              {isLocked
                ? `নির্বাচিত ফিল্টার: ${provider.nameBn}। এই কোডের বক্সটি শুধু তখনই দরকার যখন আপনি এই অ্যাপের ভেতরে নতুন করে ফিল্টার বদলাতে বা সাইট আনব্লক করতে চাইবেন।`
                : 'নিচে আপনার পছন্দের ডিএনএস ও ব্লক করার সাইটগুলো ঠিক করে লক চালু করুন। প্রাপ্ত কোডটি বিশ্বস্ত বন্ধু বা অভিভাবককে পাঠিয়ে নিজের ফোন থেকে মুছে ফেলুন।'}
            </p>
            {isLocked && dnsConfig && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/70 tabular-nums pt-1">
                {dnsConfig.lockedAt && <span>লক শুরু: {formatShortDateBn(dnsConfig.lockedAt)}</span>}
                {dnsConfig.partnerName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>কোড রক্ষক: {dnsConfig.partnerName}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>ভুল কোডের চেষ্টা: {toBnDigits(dnsConfig.failedAttempts)} বার</span>
              </div>
            )}
          </div>
        </div>

        {isLocked ? (
          <form onSubmit={handleUnlockDns} className="pt-4 border-t border-white/15 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={unlockInput}
                onChange={(e) => setUnlockInput(e.target.value.toUpperCase())}
                placeholder="বিশ্বস্ত ব্যক্তির কোড লিখুন (যেমন: NR-XXXX-XXXX)"
                className="flex-1 min-h-[46px] rounded-xl border border-white/25 bg-white/10 px-4 font-mono text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#6EE7B7]/40 focus:border-[#6EE7B7]"
              />
              <button
                type="submit"
                disabled={unlockBusy}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl bg-white text-[#0E1F1A] text-sm font-semibold hover:bg-[#ECF6F2] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlock className="w-4 h-4 shrink-0" />
                <span>{unlockBusy ? 'যাচাই চলছে...' : 'কোড দিয়ে আনলক করুন'}</span>
              </button>
            </div>

            {unlockFeedback && (
              <div
                role="alert"
                className={`rounded-xl px-4 py-3 text-sm border ${
                  unlockFeedback.type === 'error'
                    ? 'bg-[#B91C1C]/25 border-[#FCA5A5]/40 text-[#FECACA]'
                    : 'bg-[#0F6A52]/50 border-[#6EE7B7]/40 text-[#D1FAE5]'
                }`}
              >
                {unlockFeedback.text}
              </div>
            )}
          </form>
        ) : (
          <div className="pt-4 border-t border-[#E6ECE9] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="কোড রক্ষকের নাম (যেমন: বড় ভাই / বন্ধু) — ঐচ্ছিক"
                maxLength={80}
                className="min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-4 text-sm text-[#0E1F1A] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
              />

              <label className="flex items-start gap-2.5 cursor-pointer py-2">
                <input
                  type="checkbox"
                  checked={requireCodeForAccess}
                  onChange={(e) => setRequireCodeForAccess(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#B7C6BF] text-[#0F6A52]"
                />
                <span className="text-xs text-[#3C504A] leading-relaxed">
                  কঠোর প্রবেশ লক: আনলক না করা পর্যন্ত নিচের ডিএনএস পরিবর্তন প্যানেলটিও বন্ধ রাখুন (কোড ছাড়া খোলা যাবে না)।
                </span>
              </label>
            </div>

            {unlockFeedback && unlockFeedback.type === 'success' && (
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-sm text-[#065F46]">
                {unlockFeedback.text}
              </div>
            )}

            {lockError && (
              <div role="alert" className="rounded-xl bg-[#FFF5F5] border border-[#F2C9C9] px-4 py-3 text-sm text-[#991B1B]">
                {lockError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#5A6E67] max-w-xl">
                বর্তমান নির্বাচিত ফিল্টার: <strong className="text-[#0E1F1A]">{provider.nameBn}</strong>।
                লক করার পর সার্ভার এই কোডের শুধু হ্যাশ সংরক্ষণ করে — তাই কোডটি ছাড়া আনলক করা যাবে না।
              </p>
              <button
                type="button"
                onClick={handleEnableDnsLock}
                disabled={lockBusy}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl bg-[#0F6A52] text-white text-sm font-semibold hover:bg-[#0B523F] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>{lockBusy ? 'লক হচ্ছে...' : 'গার্ডিয়ান কোড দিয়ে DNS লক করুন'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Clear step-by-step phone locking guide shown while locked with strict gate */}
      {showStrictGate ? (
        <section className="bg-white border border-[#E1E7E4] rounded-2xl p-5 sm:p-8 space-y-6">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-[#0E1F1A]">
              এখন আপনার ফোনে এমনভাবে লক করুন যেন নিজেও বদলাতে না পারেন
            </h3>
            <p className="text-sm text-[#4A5D57] leading-relaxed">
              উপরের কালো বক্সটি শুধু এই অ্যাপের ভেতরকার সেটিংস লক রাখে। আপনার ফোনের মূল{' '}
              <strong>Settings</strong> থেকে যেন নিজেও DNS বন্ধ করতে না পারেন, তার জন্য আপনার ফোন
              অনুযায়ী নিচের ধাপগুলো অনুসরণ করুন:
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#F2F6F4] rounded-xl border border-[#E1E7E4]">
            <button
              type="button"
              onClick={() => setPlatform('android')}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platform !== 'ios'
                  ? 'bg-white text-[#0E1F1A] shadow-sm'
                  : 'text-[#5A6E67] hover:text-[#0E1F1A]'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Android / Samsung</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatform('ios')}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platform === 'ios'
                  ? 'bg-white text-[#0E1F1A] shadow-sm'
                  : 'text-[#5A6E67] hover:text-[#0E1F1A]'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>iPhone / iPad</span>
            </button>
          </div>

          {platform !== 'ios' ? (
            <div className="space-y-5">
              {/* Step 1: Copy & paste DNS */}
              <div className="rounded-xl bg-[#F6F8F7] border border-[#E1E7E4] p-4 sm:p-5 space-y-3">
                <p className="text-sm font-semibold text-[#0E1F1A]">
                  ধাপ ১: এই ঠিকানাটি কপি করে ফোনের Private DNS-এ বসান
                </p>
                <div className="flex items-center justify-between gap-3 bg-white border border-[#DCE4E0] rounded-xl px-3.5 py-3">
                  <span className="font-mono text-sm font-semibold text-[#0E1F1A] break-all min-w-0">
                    {resolvedPrivateDns}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('gate-dns', resolvedPrivateDns)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-[#0F6A52] text-white text-xs font-medium hover:bg-[#0B523F] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'gate-dns' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'gate-dns' ? 'কপি হয়েছে' : 'কপি করুন'}</span>
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-[#4A5D57] leading-relaxed">
                  <strong>Samsung ফোনে:</strong> Settings → Connections → More connection settings →{' '}
                  <strong>Private DNS</strong> → <strong>Private DNS provider hostname</strong> এ
                  পেস্ট করে Save করুন।
                  <br />
                  <strong>অন্যান্য Android:</strong> Settings → Network &amp; internet → Private DNS।
                </p>
              </div>

              {/* Step 2: How to block yourself from deleting it */}
              <div className="rounded-xl bg-[#FFFDF5] border border-[#E8DFB8] p-4 sm:p-5 space-y-3">
                <p className="text-sm font-semibold text-[#0E1F1A]">
                  ধাপ ২: নিজেও যেন Settings থেকে বদলাতে বা ডিলিট করতে না পারেন
                </p>
                <ul className="space-y-2.5 text-xs sm:text-sm text-[#3C504A] leading-relaxed">
                  <li>
                    <strong>সবচেয়ে নিরাপদ উপায় — Google Family Link (ফ্রি):</strong> আপনার বিশ্বস্ত
                    বন্ধু বা বড় ভাইয়ের ফোনে Family Link অ্যাপ ইনস্টল করে ওনাকে অভিভাবক (Parent) বানিয়ে
                    দিন। তখন উনার অনুমতি ছাড়া আপনি নিজে ফোনের Private DNS বদলাতে বা অ্যাপ মুছতে
                    পারবেন না।
                  </li>
                  <li>
                    <strong>দ্বিতীয় উপায় — Settings অ্যাপ লক করুন:</strong> Play Store থেকে{' '}
                    <strong>AppLock</strong> বা <strong>Stay Focused</strong> নামিয়ে{' '}
                    <strong>Settings</strong> অ্যাপে লক দিন এবং পাসওয়ার্ডটি বিশ্বস্ত কাউকে দিয়ে দিন
                    (নিজে ভুলে যান)।
                  </li>
                </ul>
              </div>

              {/* Step 3: Explain the code box clearly */}
              <p className="text-xs text-[#5A6E67] leading-relaxed">
                মনে রাখুন: উপরের কালো বক্সের <strong>“কোড দিয়ে আনলক করুন”</strong> অপশনটি শুধু এই
                অ্যাপের ভেতরে ডিএনএস তালিকা বদলানোর জন্য—এটা ফোনের Settings খোলে না।
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-[#4A5D57] leading-relaxed">
                <strong>লক্ষ্য করুন:</strong> নিচের <code>.mobileconfig</code> ফাইলটি{' '}
                <strong>শুধুমাত্র আইফোন বা আইপ্যাডের জন্য</strong> (Android/Samsung ফোনে এটি কাজ করে না)।
              </p>
              <button
                type="button"
                onClick={handleDownloadMobileconfig}
                disabled={downloading}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{downloading ? 'তৈরি হচ্ছে...' : 'আইফোন প্রোফাইল ডাউনলোড (.mobileconfig)'}</span>
              </button>
              <p className="text-xs sm:text-sm text-[#4A5D57] leading-relaxed">
                Safari থেকে ডাউনলোড করে Settings → General → VPN &amp; Device Management থেকে
                Install করুন। এরপর ডিলিট ঠেকাতে বিশ্বস্ত কাউকে দিয়ে <strong>Screen Time Passcode</strong>{' '}
                সেট করান।
              </p>
              {downloadError && (
                <p className="text-xs text-[#991B1B]">{downloadError}</p>
              )}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Provider Selector Grid */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[#0E1F1A]">০১. ডিএনএস ফিল্টার নির্বাচন করুন</h2>
              {isLocked && (
                <span className="text-xs font-medium text-[#B91C1C]">পরিবর্তন লক করা আছে</span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {DNS_PROVIDERS.map((p) => {
                const active = p.id === effectiveProviderId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isLocked && !active}
                    onClick={() => {
                      if (isLocked) return;
                      setSelectedId(p.id);
                      setDownloadError('');
                    }}
                    className={`text-left rounded-2xl p-5 border transition-colors flex flex-col justify-between gap-4 ${
                      active
                        ? 'bg-[#ECF6F2] border-[#0F6A52]'
                        : isLocked
                          ? 'bg-[#F4F6F5] border-[#E1E7E4] opacity-55 cursor-not-allowed'
                          : 'bg-white border-[#E1E7E4] hover:border-[#B8CBC3] cursor-pointer'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#0E1F1A] leading-snug">{p.nameBn}</h3>
                        {active && (isLocked ? <Lock className="w-4 h-4 text-[#0F6A52] shrink-0 mt-0.5" /> : <Check className="w-4 h-4 text-[#0F6A52] shrink-0 mt-0.5" />)}
                      </div>
                      <p className="text-xs text-[#4A5D57] leading-relaxed">{p.shortDescBn}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#5A6E67] border-t border-[#DCE4E0]/70 pt-3">
                      <span>{p.blocklistStrengthBn}</span>
                      {p.safeSearchEnforced && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0F6A52] font-medium">SafeSearch চালু</span>
                        </>
                      )}
                      {p.youtubeRestricted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0F6A52] font-medium">YouTube সীমাবদ্ধ</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom Blocked Domains (One-way hardening while locked!) */}
          <section className="bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-[#0E1F1A]">
                ০২. ব্যক্তিগত ব্লকলিস্ট (অতিরিক্ত সাইট বন্ধ রাখুন)
              </h2>
              <p className="text-sm text-[#4A5D57]">
                {isLocked
                  ? 'লক অবস্থাতেও নতুন সাইট যুক্ত করা যাবে, কিন্তু গার্ডিয়ান কোড ছাড়া কোনো সাইট তালিকা থেকে মোছা যাবে না।'
                  : 'অশ্লীলতা বা আসক্তি তৈরি করে এমন অতিরিক্ত সাইট (যেমন reddit.com, x.com) যুক্ত করুন। লক করলে তা আর মুছতে পারবেন না।'}
              </p>
            </div>

            <form onSubmit={handleAddDomain} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={domainDraft}
                onChange={(e) => setDomainDraft(e.target.value)}
                placeholder="ডোমেইন লিখুন (যেমন: reddit.com)"
                className="flex-1 min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-4 font-mono text-sm text-[#0E1F1A] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
              />
              <button
                type="submit"
                disabled={domainBusy}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#0E1F1A] text-white text-sm font-medium hover:bg-[#19332B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{domainBusy ? 'যুক্ত হচ্ছে...' : 'ব্লকলিস্টে যুক্ত করুন'}</span>
              </button>
            </form>

            {domainError && (
              <p role="alert" className="text-xs text-[#991B1B]">{domainError}</p>
            )}

            {localDomains.length > 0 ? (
              <div className="divide-y divide-[#EDF2F0] border border-[#E1E7E4] rounded-xl overflow-hidden">
                {localDomains.map((d) => (
                  <div key={d} className="px-4 py-3 bg-[#F9FBFA] flex items-center justify-between gap-3">
                    <span className="font-mono text-sm text-[#0E1F1A] truncate">{d}</span>
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1 text-xs text-[#5A6E67] whitespace-nowrap shrink-0">
                        <Lock className="w-3.5 h-3.5" />
                        <span>লকড</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRemoveDomain(d)}
                        aria-label={`${d} মুছে ফেলুন`}
                        className="inline-flex items-center gap-1 text-xs text-[#991B1B] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>মুছুন</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#647870]">
                এখনো কোনো অতিরিক্ত কাস্টম ডোমেইন যুক্ত করা হয়নি।
              </p>
            )}
          </section>

          {/* Platform Setup Workspace */}
          <section className="bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#E6ECE9]">
              <div>
                <p className="text-xs text-[#0F6A52] font-medium">০৩. ডিভাইসে সংযোগ ও ডিলিট-প্রতিরোধ</p>
                <h2 className="text-xl font-semibold text-[#0E1F1A] mt-0.5">{provider.nameBn}</h2>
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-[#F2F6F4] rounded-xl border border-[#E1E7E4] self-start">
                {[
                  { key: 'android' as const, label: 'Android', icon: Smartphone },
                  { key: 'ios' as const, label: 'iPhone / iPad', icon: Shield },
                  { key: 'router' as const, label: 'রাউটার ও পিসি', icon: Wifi },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = platform === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setPlatform(item.key)}
                      className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-[#0E1F1A] shadow-sm'
                          : 'text-[#5A6E67] hover:text-[#0E1F1A]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {provider.id === 'nextdns' && (
              <div className="rounded-xl bg-[#F6FAF8] border border-[#CFE0D8] p-4 space-y-2">
                <label htmlFor="connect-nextdns-id" className="block text-sm font-medium text-[#0E1F1A]">
                  আপনার NextDNS Profile ID {isLocked ? '(লকড)' : ''}
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="connect-nextdns-id"
                    type="text"
                    readOnly={isLocked}
                    value={effectiveNextDnsId}
                    onChange={(e) => setNextdnsId(e.target.value)}
                    placeholder="যেমন: 4f8a21"
                    className="flex-1 min-h-[44px] rounded-xl border border-[#CED9D4] bg-white px-4 font-mono text-sm text-[#0E1F1A] placeholder:text-[#7A8C85] read-only:bg-[#EFF4F2]"
                  />
                  <a
                    href="https://my.nextdns.io"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#CED9D4] bg-white text-sm font-medium text-[#0E1F1A] hover:bg-[#EFF4F2] whitespace-nowrap shrink-0"
                  >
                    <span>ফ্রি আইডি খুলুন</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                </div>
              </div>
            )}

            {/* Android Setup + Anti-Delete Lock Steps */}
            {platform === 'android' && (
              <div className="space-y-6">
                <div className="rounded-xl bg-[#F6F8F7] border border-[#E1E7E4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-[#5A6E67]">Android Private DNS Hostname</p>
                    <p className="font-mono text-base sm:text-lg font-semibold text-[#0E1F1A] break-all">
                      {resolvedPrivateDns}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('android-host', resolvedPrivateDns)}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'android-host' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedKey === 'android-host' ? 'কপি হয়েছে' : 'ঠিকানা কপি করুন'}</span>
                  </button>
                </div>

                <ol className="space-y-3 text-sm text-[#1E302A] leading-relaxed">
                  <li className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5 shrink-0">০১.</span>
                    <span>
                      ফোনের <strong>Settings → Network &amp; internet → Private DNS → Private DNS provider hostname</strong>-এ উপরের ঠিকানাটি দিয়ে <strong>Save</strong> করুন।
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5 shrink-0">০২.</span>
                    <span>
                      <strong>ডিলিট/পরিবর্তন বন্ধ করুন (Google Family Link):</strong> একজন বিশ্বস্ত বন্ধু বা অভিভাবককে Parent করে আপনার ফোন supervise করলে আপনি নিজে Private DNS বদলাতে পারবেন না।
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5 shrink-0">০৩.</span>
                    <span>
                      <strong>সর্বোচ্চ হার্ডওয়্যার লক (ADB Device Owner):</strong> নিজস্ব লকার অ্যাপে <code>DISALLOW_CONFIG_PRIVATE_DNS</code> চালু করলে সেটিংসের ভেতর থেকে Private DNS মেনুটিই বন্ধ হয়ে যাবে।
                    </span>
                  </li>
                </ol>

                <div className="rounded-xl bg-[#0E1F1A] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-[11px] text-[#A7F3D0]">নেটিভ Android Device Owner উদাহরণ কমান্ড</p>
                    <p className="font-mono text-xs sm:text-sm text-white/90 break-all">{adbCommand}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('adb-cmd', adbCommand)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-lg bg-white/15 text-xs font-medium text-white hover:bg-white/25 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'adb-cmd' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'adb-cmd' ? 'কপি হয়েছে' : 'কপি'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* iPhone / iPad .mobileconfig Setup */}
            {platform === 'ios' && (
              <div className="space-y-6">
                <div className="rounded-xl bg-[#F6F8F7] border border-[#E1E7E4] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-[#5A6E67]">Apple এনক্রিপ্টেড DoH কনফিগারেশন ফাইল</p>
                      <p className="font-mono text-sm font-medium text-[#0E1F1A] break-all">
                        {resolvedDohUrl}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadMobileconfig}
                      disabled={downloading}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>{downloading ? 'তৈরি হচ্ছে...' : '.mobileconfig ডাউনলোড'}</span>
                    </button>
                  </div>

                  <label className="flex items-start gap-2.5 pt-3 border-t border-[#E1E7E4] cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      checked={isLocked ? true : disallowRemoval}
                      onChange={(e) => setDisallowRemoval(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-[#B7C6BF] text-[#0F6A52] disabled:opacity-70"
                    />
                    <span className="text-xs text-[#4A5D57] leading-relaxed">
                      <strong>PayloadRemovalDisallowed</strong> বাধ্যতামূলক রাখুন{' '}
                      {isLocked ? '(লকড অবস্থায় সার্ভার স্বয়ংক্রিয়ভাবে চালু রাখবে)' : '(MDM / Supervised আইফোনে প্রোফাইল ডিলিট রোধ করে)'}।
                    </span>
                  </label>

                  {downloadError && (
                    <div role="alert" className="flex items-center gap-2 text-xs text-[#991B1B] bg-[#FFF5F5] border border-[#F2C9C9] rounded-lg px-3 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{downloadError}</span>
                    </div>
                  )}
                </div>

                <ol className="space-y-3 text-sm text-[#1E302A] leading-relaxed">
                  <li className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5 shrink-0">০১.</span>
                    <span>আইফোনের <strong>Safari</strong> ব্রাউজার থেকে প্রোফাইল ডাউনলোড করে <strong>Settings → General → VPN &amp; Device Management</strong> থেকে <strong>Install</strong> করুন।</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5 shrink-0">০২.</span>
                    <span>ডিলিট বন্ধ রাখতে বিশ্বস্ত বন্ধুকে দিয়ে <strong>Screen Time Passcode</strong> সেট করান অথবা ম্যাকের Apple Configurator দিয়ে Supervised Mode চালু করুন।</span>
                  </li>
                </ol>
              </div>
            )}

            {/* Router & PC Setup */}
            {platform === 'router' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { key: 'ip1', label: 'Primary IPv4 DNS', value: provider.ipv4Primary },
                    { key: 'ip2', label: 'Secondary IPv4 DNS', value: provider.ipv4Secondary },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl bg-[#F6F8F7] border border-[#E1E7E4] p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs text-[#5A6E67]">{item.label}</p>
                        <p className="font-mono text-lg font-semibold text-[#0E1F1A] tabular-nums">{item.value}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.key, item.value)}
                        className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-3 rounded-lg bg-white border border-[#CED9D4] text-xs font-medium text-[#0E1F1A] hover:bg-[#EFF4F2] cursor-pointer"
                      >
                        {copiedKey === item.key ? <Check className="w-4 h-4 text-[#0F6A52]" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-[#F6FAF8] border border-[#CFE0D8] p-5">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#0E1F1A]">
                      SafeSearch ও কাস্টম ব্লকলিস্ট Hosts ফাইল
                    </h3>
                    <p className="text-xs text-[#4A5D57] leading-relaxed">
                      আপনার যুক্ত করা {toBnDigits(localDomains.length)}টি কাস্টম ডোমেইনসহ তৈরি SafeSearch hosts ফাইল ডাউনলোড করুন।
                    </p>
                  </div>
                  <a
                    href={`/api/dns/hosts?deviceId=${encodeURIComponent(deviceId)}`}
                    download="noor-shield-safesearch-hosts.txt"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#0E1F1A] text-white text-sm font-medium hover:bg-[#19332B] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Hosts ফাইল ডাউনলোড</span>
                  </a>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-[#E6ECE9] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#5A6E67]">
              <p className="leading-relaxed max-w-2xl">{provider.notesBn}</p>
              <a
                href={provider.officialSite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#0F6A52] font-medium hover:underline whitespace-nowrap shrink-0"
              >
                <span>অফিশিয়াল সাইট</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        </>
      )}

      {/* One-time Guardian Code Modal for DNS Lock */}
      {revealedCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1F1A]/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
            <div className="space-y-1.5">
              <h3 className="text-xl font-semibold text-[#0E1F1A]">এককালীন ডিএনএস গার্ডিয়ান কোড</h3>
              <p className="text-sm text-[#5A6E67] leading-relaxed">
                এই কোডটি <strong>শুধুমাত্র একবারই</strong> দেখানো হচ্ছে। এটি আপনার বিশ্বস্ত বন্ধু বা
                অভিভাবকের কাছে পাঠিয়ে দিন এবং নিজের ফোন/মেসেজ থেকে মুছে ফেলুন। ওই ব্যক্তি কোড না দিলে
                আর কেউ ডিএনএস পরিবর্তন বা আনলক করতে পারবে না।
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F8F6] border border-[#CED9D4] px-4 py-3.5">
              <span className="font-mono text-xl font-semibold tracking-wider text-[#0E1F1A] tabular-nums">
                {revealedCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopy('modal-dns-code', revealedCode)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-[#0E1F1A] text-white text-xs font-medium hover:bg-[#19332B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'modal-dns-code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'modal-dns-code' ? 'কপি হয়েছে' : 'কোড কপি'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleCopy('modal-dns-msg', shareMessage)}
              className="w-full min-h-[42px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] text-[#0E1F1A] text-sm font-medium hover:bg-[#EFF4F2] transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {copiedKey === 'modal-dns-msg' ? <Check className="w-4 h-4 text-[#0F6A52]" /> : <Copy className="w-4 h-4" />}
              <span>{copiedKey === 'modal-dns-msg' ? 'বার্তা কপি হয়েছে' : 'অভিভাবককে পাঠানোর বার্তা কপি করুন'}</span>
            </button>

            <button
              type="button"
              onClick={() => setRevealedCode(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] transition-colors cursor-pointer"
            >
              আমি কোডটি বিশ্বস্ত ব্যক্তির কাছে পাঠিয়ে দিয়েছি
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
