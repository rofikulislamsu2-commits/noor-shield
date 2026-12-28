import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  ShieldCheck,
  ArrowRight,
  Clock,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import { CommitmentRecord, DnsProviderId, LockMode, TabKey } from '../types/shield';
import { DNS_PROVIDERS, DURATION_PRESETS } from '../data/dnsProviders';
import {
  formatDateBn,
  formatShortDateBn,
  getCountdown,
  padTwo,
  toBnDigits,
} from '../utils/formatters';
import { PWAInstallButton } from './PWAInstallButton';

interface VaultViewProps {
  record: CommitmentRecord | null;
  serverNow: number;
  loading: boolean;
  onNavigate: (tab: TabKey) => void;
  onActivateLock: (payload: {
    durationMinutes: number;
    mode: LockMode;
    providerId: DnsProviderId;
    nextdnsId?: string;
    pledgeText: string;
    partnerName?: string;
  }) => Promise<{ oneTimeGuardianCode: string | null }>;
  onAttemptUnlock: (code?: string) => Promise<{ ok: boolean; message: string }>;
  onAddCheckin: (note: string) => Promise<void>;
}

const HERO_IMG = '/src/assets/images/hero_sanctuary_shield_1798464298418.jpg';

export function VaultView({
  record,
  serverNow,
  loading,
  onNavigate,
  onActivateLock,
  onAttemptUnlock,
  onAddCheckin,
}: VaultViewProps) {
  const [selectedMinutes, setSelectedMinutes] = useState<number>(7 * 24 * 60);
  const [customDays, setCustomDays] = useState<string>('');
  const [mode, setMode] = useState<LockMode>('strict_irrevocable');
  const [providerId, setProviderId] = useState<DnsProviderId>('adguard-family');
  const [nextdnsId, setNextdnsId] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [pledgeText, setPledgeText] = useState(
    'আমি আল্লাহর সন্তুষ্টি, মানসিক প্রশান্তি ও আত্মমর্যাদার জন্য নির্ধারিত সময় পর্যন্ত সকল অশ্লীল কনটেন্ট থেকে দূরে থাকার দৃঢ় প্রতিশ্রুতি দিচ্ছি।'
  );
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Generated one-time guardian code modal
  const [revealedCode, setRevealedCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  // Active lock controls
  const [unlockCode, setUnlockCode] = useState('');
  const [unlockFeedback, setUnlockFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [checkinNote, setCheckinNote] = useState('');
  const [checkinBusy, setCheckinBusy] = useState(false);

  const isLocked = Boolean(record?.active && serverNow < record.expiresAt);
  const countdown = useMemo(() => {
    if (!record || !isLocked) return null;
    return getCountdown(serverNow, record.startedAt, record.expiresAt);
  }, [record, isLocked, serverNow]);

  const activeProviderName = useMemo(() => {
    const id = record?.providerId ?? providerId;
    return DNS_PROVIDERS.find((p) => p.id === id)?.nameBn ?? 'অ্যাডগার্ড ফ্যামিলি ডিএনএস';
  }, [record?.providerId, providerId]);

  const effectiveMinutes = useMemo(() => {
    const parsedCustom = Number(customDays);
    if (customDays.trim() !== '' && Number.isFinite(parsedCustom) && parsedCustom >= 1) {
      return Math.min(365 * 24 * 60, Math.round(parsedCustom * 24 * 60));
    }
    return selectedMinutes;
  }, [customDays, selectedMinutes]);

  const handleLockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!confirmed) {
      setFormError('লক চালু করার আগে প্রতিশ্রুতির শর্তে টিক চিহ্ন দিন।');
      return;
    }

    if (providerId === 'nextdns' && !/^[a-zA-Z0-9]{4,16}$/.test(nextdnsId.trim())) {
      setFormError('NextDNS ব্যবহার করতে সঠিক ৪–১৬ অক্ষরের Profile ID লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onActivateLock({
        durationMinutes: effectiveMinutes,
        mode,
        providerId,
        nextdnsId: providerId === 'nextdns' ? nextdnsId.trim() : undefined,
        pledgeText,
        partnerName: partnerName.trim() || undefined,
      });
      setConfirmed(false);
      setUnlockFeedback(null);
      if (result.oneTimeGuardianCode) {
        setRevealedCode(result.oneTimeGuardianCode);
        setCodeCopied(false);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'লক চালু করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEarlyUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockBusy(true);
    setUnlockFeedback(null);
    try {
      const res = await onAttemptUnlock(record?.mode === 'guardian_code' ? unlockCode : undefined);
      setUnlockFeedback({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
      if (res.ok) setUnlockCode('');
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleCheckinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckinBusy(true);
    try {
      await onAddCheckin(checkinNote);
      setCheckinNote('');
    } finally {
      setCheckinBusy(false);
    }
  };

  const copyCode = async () => {
    if (!revealedCode) return;
    try {
      await navigator.clipboard.writeText(revealedCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    } catch {
      // clipboard blocked fallback
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#0F6A52] tracking-wide">
              ডিজিটাল সুরক্ষা ও সময়-লক প্রতিশ্রুতি
            </p>
            <h1
              className="text-[clamp(1.9rem,3.5vw,3rem)] font-bold text-[#0E1F1A] leading-[1.18] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              নিজের প্রতিশ্রুতি ও মোবাইলের নেটওয়ার্ক সুরক্ষাকে একসাথে লক করুন
            </h1>
            <p className="text-[15px] sm:text-base text-[#4A5D57] leading-relaxed max-w-2xl">
              কাহাফ গার্ডের মতো মোবাইল ডিএনএস ফিল্টার, আইফোনের এনক্রিপ্টেড প্রোফাইল ডাউনলোড এবং
              সার্ভার-নিয়ন্ত্রিত সময়-লক — যেন দুর্বল মুহূর্তেও আপনি নিজে সুরক্ষা বন্ধ করতে না পারেন।
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const target = document.getElementById('vault-action-section');
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{isLocked ? 'সক্রিয় লক দেখুন' : 'নতুন লক চালু করুন'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('connect')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border border-[#CED9D4] bg-white text-[#0E1F1A] text-sm font-medium hover:bg-[#EFF4F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>মোবাইল সংযোগ</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <PWAInstallButton />
          </div>
        </div>

        {/* Hero Visual Anchor with Server Countdown Overlay */}
        <div className="lg:col-span-5 relative min-h-[280px] sm:min-h-[320px] rounded-2xl overflow-hidden bg-[#0E1F1A] border border-[#E1E7E4]">
          {!heroImgFailed ? (
            <img
              src={HERO_IMG}
              alt="শান্ত ও সুরক্ষিত স্থাপত্য আঙিনা"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0E1F1A] via-[#0F6A52] to-[#0B523F]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0E1F1A]/90 via-[#0E1F1A]/45 to-[#0E1F1A]/15" />

          <div className="relative z-10 h-full flex flex-col justify-between p-6 text-white">
            <div className="flex items-center justify-between gap-2 text-xs text-white/85">
              <span>{isLocked ? 'সুরক্ষা লক সক্রিয়' : 'লক অবস্থা: প্রস্তুত'}</span>
              <span className="font-mono tabular-nums">
                {isLocked && record?.mode === 'strict_irrevocable'
                  ? 'পূর্ণ সময় লক'
                  : isLocked
                    ? 'গার্ডিয়ান কোড'
                    : 'সার্ভার সিঙ্কড'}
              </span>
            </div>

            {isLocked && countdown ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-white/75">মেয়াদ শেষ হতে বাকি</p>
                  <div className="mt-2 grid grid-cols-4 gap-2 tabular-nums">
                    {[
                      { val: padTwo(countdown.days), label: 'দিন' },
                      { val: padTwo(countdown.hours), label: 'ঘণ্টা' },
                      { val: padTwo(countdown.minutes), label: 'মিনিট' },
                      { val: padTwo(countdown.seconds), label: 'সেকেন্ড' },
                    ].map((unit) => (
                      <div key={unit.label} className="rounded-xl bg-white/12 backdrop-blur-sm px-2 py-2.5 text-center border border-white/15">
                        <div className="font-mono text-2xl sm:text-3xl font-semibold leading-none tracking-tight">
                          {toBnDigits(unit.val)}
                        </div>
                        <div className="mt-1 text-[11px] text-white/80">{unit.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full bg-[#6EE7B7] transition-transform duration-300 origin-left"
                      style={{ transform: `scaleX(${countdown.progressPercent / 100})` }}
                    />
                  </div>
                  <p className="text-xs text-white/80 tabular-nums">
                    শেষ হবে: {record ? formatDateBn(record.expiresAt) : ''}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <ShieldCheck className="w-8 h-8 text-[#A7F3D0]" />
                <h2 className="text-xl font-semibold text-white">শক্তিশালী আত্ম-নিয়ন্ত্রণ শুরু করুন</h2>
                <p className="text-sm text-white/80 leading-relaxed">
                  নিচে সময়সীমা নির্বাচন করুন। লক সক্রিয় হলে সার্ভারের প্রকৃত ঘড়ি অনুযায়ী নির্ধারিত
                  সময়ের আগে তা আর বন্ধ করা যাবে না।
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4-column unboxed summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-[#E1E7E4] rounded-2xl p-5 sm:p-6">
        <div className="space-y-1">
          <p className="text-xs text-[#5A6E67]">বর্তমান অবস্থা</p>
          <p className="text-lg font-semibold text-[#0E1F1A]">
            {loading ? 'যাচাই হচ্ছে...' : isLocked ? 'কঠোর লক সক্রিয়' : 'চালুর জন্য প্রস্তুত'}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-[#5A6E67]">সংযুক্ত ফিল্টার</p>
          <p className="text-base font-semibold text-[#0E1F1A] truncate">{activeProviderName.split(' (')[0]}</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-[#5A6E67]">পবিত্র দিনের চেক-ইন</p>
          <p className="text-lg font-semibold text-[#0E1F1A] tabular-nums font-mono">
            {toBnDigits(record?.checkins.length ?? 0)} বার
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-[#5A6E67]">প্রতিরোধকৃত খোলার চেষ্টা</p>
          <p className="text-lg font-semibold text-[#0E1F1A] tabular-nums font-mono">
            {toBnDigits(record?.failedUnlockAttempts ?? 0)} বার
          </p>
        </div>
      </section>

      {/* Main Action Section: Create Lock OR Manage Active Locked Vault */}
      <section id="vault-action-section" className="scroll-mt-24">
        {isLocked && record ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Pledge & Daily Check-ins */}
            <div className="lg:col-span-7 bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-medium text-[#0F6A52]">আপনার সংরক্ষিত প্রতিশ্রুতি</p>
                <p className="mt-2 text-lg font-medium text-[#0E1F1A] leading-relaxed">
                  “{record.pledgeText}”
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5A6E67] tabular-nums">
                  <span>শুরু: {formatShortDateBn(record.startedAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>শেষ: {formatShortDateBn(record.expiresAt)}</span>
                  {record.partnerName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>সাক্ষী / অভিভাবক: {record.partnerName}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="pt-6 border-t border-[#E6ECE9] space-y-4">
                <h3 className="text-base font-semibold text-[#0E1F1A]">
                  দৈনিক পবিত্র থাকার চেক-ইন
                </h3>
                <form onSubmit={handleCheckinSubmit} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={checkinNote}
                    onChange={(e) => setCheckinNote(e.target.value)}
                    placeholder="আজকের অগ্রগতি বা অনুভূতি লিখুন (ঐচ্ছিক)"
                    maxLength={180}
                    className="flex-1 min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-4 text-sm text-[#0E1F1A] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
                  />
                  <button
                    type="submit"
                    disabled={checkinBusy}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>{checkinBusy ? 'সংরক্ষণ হচ্ছে...' : 'চেক-ইন যোগ করুন'}</span>
                  </button>
                </form>

                {record.checkins.length > 0 ? (
                  <ul className="divide-y divide-[#EDF2F0]">
                    {record.checkins.slice(0, 6).map((item) => (
                      <li key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                        <span className="text-sm text-[#1E302A]">{item.note}</span>
                        <span className="text-xs text-[#647870] tabular-nums shrink-0">
                          {formatShortDateBn(item.timestamp)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[#647870]">
                    এখনো কোনো চেক-ইন যোগ করা হয়নি। প্রতিদিন একটি সংক্ষিপ্ত নোট লিখে আপনার আত্মবিশ্বাস বাড়ান।
                  </p>
                )}
              </div>
            </div>

            {/* Locked Controls / Early Unlock Verification */}
            <div className="lg:col-span-5 bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-7 space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FDECEC] text-[#B91C1C] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#0E1F1A]">
                    {record.mode === 'strict_irrevocable'
                      ? 'পূর্ণ সময় লক চালু রয়েছে'
                      : 'গার্ডিয়ান কোড লক চালু রয়েছে'}
                  </h3>
                  <p className="mt-1 text-sm text-[#5A6E67] leading-relaxed">
                    {record.mode === 'strict_irrevocable'
                      ? 'আপনি কোনো রিকভারি কোড ছাড়াই লক চালু করেছেন। ফোনের ঘড়ি বদলালেও সার্ভার নির্ধারিত সময়ের আগে আনলক করবে না।'
                      : 'সময়ের আগে খুলতে আপনার বিশ্বস্ত বন্ধু বা অভিভাবকের কাছে সংরক্ষিত এককালীন গার্ডিয়ান কোড প্রয়োজন হবে।'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleEarlyUnlock} className="space-y-3 pt-3 border-t border-[#E6ECE9]">
                {record.mode === 'guardian_code' && (
                  <div>
                    <label htmlFor="guardian-code-input" className="block text-xs font-medium text-[#3C504A] mb-1.5">
                      গার্ডিয়ান রিকভারি কোড
                    </label>
                    <input
                      id="guardian-code-input"
                      type="text"
                      value={unlockCode}
                      onChange={(e) => setUnlockCode(e.target.value.toUpperCase())}
                      placeholder="NR-XXXX-XXXX"
                      className="w-full min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-4 font-mono text-sm text-[#0E1F1A] placeholder:text-[#8B9D96] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={unlockBusy}
                  className="w-full min-h-[44px] rounded-xl border border-[#E5C5C5] bg-[#FFF8F8] text-[#991B1B] text-sm font-medium hover:bg-[#FEECEC] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {unlockBusy
                    ? 'সার্ভার যাচাই করছে...'
                    : record.mode === 'strict_irrevocable'
                      ? 'সময়ের আগে খোলার চেষ্টা করুন (ব্লক হবে)'
                      : 'গার্ডিয়ান কোড দিয়ে যাচাই করুন'}
                </button>
              </form>

              {unlockFeedback && (
                <div
                  role="alert"
                  className={`rounded-xl p-3.5 text-sm leading-relaxed border ${
                    unlockFeedback.type === 'error'
                      ? 'bg-[#FFF5F5] border-[#F2C9C9] text-[#991B1B]'
                      : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  }`}
                >
                  {unlockFeedback.text}
                </div>
              )}

              <div className="pt-2 text-xs text-[#5A6E67] leading-relaxed">
                মনে রাখবেন: মোবাইলের নেটওয়ার্কে অশ্লীল কনটেন্ট ও সার্চ ব্লক সক্রিয় রাখতে{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('connect')}
                  className="text-[#0F6A52] font-medium underline underline-offset-2 cursor-pointer"
                >
                  মোবাইল সংযোগ
                </button>{' '}
                ট্যাব থেকে ডিএনএস সেটআপ সম্পন্ন করুন।
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleLockSubmit}
            className="bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 space-y-8"
          >
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 pb-5 border-b border-[#E6ECE9]">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold text-[#0E1F1A]">
                  নতুন সময়-লক প্রতিশ্রুতি চালু করুন
                </h2>
                <p className="mt-1 text-sm text-[#5A6E67]">
                  নির্ধারিত সময় ও সুরক্ষা মোড বেছে নিন। লক চালু হলে সার্ভারের প্রকৃত সময়ের আগে তা বাতিল করা যাবে না।
                </p>
              </div>
              {record && !record.active && record.unlockedReason === 'expired' && (
                <p className="text-xs font-medium text-[#0F6A52]">
                  অভিনন্দন — আপনার পূর্ববর্তী লক সফলভাবে পূর্ণ হয়েছে।
                </p>
              )}
            </div>

            {/* Duration Selection */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-[#0E1F1A]">
                ০১. কতদিনের জন্য লক করবেন?
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {DURATION_PRESETS.map((preset) => {
                  const active = customDays.trim() === '' && selectedMinutes === preset.minutes;
                  return (
                    <button
                      key={preset.minutes}
                      type="button"
                      onClick={() => {
                        setSelectedMinutes(preset.minutes);
                        setCustomDays('');
                      }}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                        active
                          ? 'bg-[#0E1F1A] text-white border-[#0E1F1A]'
                          : 'bg-[#F6F8F7] text-[#1E302A] border-[#D8E1DD] hover:bg-[#EBF1EE]'
                      }`}
                    >
                      {preset.labelBn}
                    </button>
                  );
                })}
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={customDays}
                    onChange={(e) => setCustomDays(e.target.value)}
                    placeholder="নিজের দিন"
                    className="w-28 min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-3 text-sm tabular-nums text-[#0E1F1A] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
                  />
                  <span className="text-xs text-[#5A6E67] whitespace-nowrap">দিন</span>
                </div>
              </div>
            </div>

            {/* Lock Mode Selection */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-[#0E1F1A]">
                ০২. আনলক নিয়ন্ত্রণ মোড
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setMode('strict_irrevocable')}
                  className={`text-left rounded-xl p-5 border transition-colors cursor-pointer ${
                    mode === 'strict_irrevocable'
                      ? 'bg-[#ECF6F2] border-[#0F6A52]'
                      : 'bg-[#F9FBFA] border-[#DCE4E0] hover:bg-[#F2F6F4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0E1F1A]">
                      কোনো কোড নয় — পূর্ণ সময় লক
                    </span>
                    <Clock className="w-4 h-4 text-[#0F6A52] shrink-0" />
                  </div>
                  <p className="mt-2 text-sm text-[#4A5D57] leading-relaxed">
                    সর্বোচ্চ কঠোর মোড। কোনো রিকভারি কোড তৈরি হবে না — সময় শেষ না হওয়া পর্যন্ত আপনি
                    বা সার্ভার কেউই আগে খুলতে পারবে না।
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('guardian_code')}
                  className={`text-left rounded-xl p-5 border transition-colors cursor-pointer ${
                    mode === 'guardian_code'
                      ? 'bg-[#ECF6F2] border-[#0F6A52]'
                      : 'bg-[#F9FBFA] border-[#DCE4E0] hover:bg-[#F2F6F4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0E1F1A]">
                      গার্ডিয়ান রিকভারি কোড (অভিভাবক/বন্ধু)
                    </span>
                    <KeyRound className="w-4 h-4 text-[#0F6A52] shrink-0" />
                  </div>
                  <p className="mt-2 text-sm text-[#4A5D57] leading-relaxed">
                    একবারই একটি গোপন কোড দেখানো হবে। কোডটি বিশ্বস্ত বন্ধুকে দিয়ে নিজের ফোন থেকে মুছে
                    ফেলুন — জরুরি প্রয়োজনে কেবল তিনিই খুলতে পারবেন।
                  </p>
                </button>
              </div>
            </div>

            {/* DNS Provider & Pledge */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <label htmlFor="provider-select" className="block text-sm font-semibold text-[#0E1F1A]">
                  ০৩. সংযুক্ত ডিএনএস ফিল্টার
                </label>
                <select
                  id="provider-select"
                  value={providerId}
                  onChange={(e) => setProviderId(e.target.value as DnsProviderId)}
                  className="w-full min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-3.5 text-sm text-[#0E1F1A] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
                >
                  {DNS_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameBn}
                    </option>
                  ))}
                </select>

                {providerId === 'nextdns' && (
                  <input
                    type="text"
                    value={nextdnsId}
                    onChange={(e) => setNextdnsId(e.target.value)}
                    placeholder="NextDNS Profile ID (যেমন: a1b2c3)"
                    className="w-full min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-3.5 font-mono text-sm text-[#0E1F1A] placeholder:text-[#7A8C85]"
                  />
                )}

                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="বিশ্বস্ত বন্ধু / অভিভাবকের নাম (ঐচ্ছিক)"
                  maxLength={80}
                  className="w-full min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-3.5 text-sm text-[#0E1F1A] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
                />
              </div>

              <div className="space-y-3">
                <label htmlFor="pledge-textarea" className="block text-sm font-semibold text-[#0E1F1A]">
                  ০৪. আপনার ব্যক্তিগত প্রতিশ্রুতি
                </label>
                <textarea
                  id="pledge-textarea"
                  value={pledgeText}
                  onChange={(e) => setPledgeText(e.target.value)}
                  rows={4}
                  maxLength={300}
                  className="w-full rounded-xl border border-[#CED9D4] bg-[#F9FBFA] p-3.5 text-sm text-[#0E1F1A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
                />
              </div>
            </div>

            {/* Confirmation & Submit */}
            <div className="pt-5 border-t border-[#E6ECE9] space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-[#B7C6BF] text-[#0F6A52] focus:ring-[#0F6A52]"
                />
                <span className="text-sm text-[#1E302A] leading-relaxed">
                  আমি সজ্ঞানে প্রতিশ্রুতি দিচ্ছি এবং বুঝেছি যে{' '}
                  <strong className="font-semibold text-[#0E1F1A] tabular-nums">
                    {toBnDigits(Math.round(effectiveMinutes / 1440))} দিন
                  </strong>{' '}
                  মেয়াদ শেষ হওয়ার আগে এই সময়-লক বন্ধ করা যাবে না।
                </span>
              </label>

              {formError && (
                <div role="alert" className="flex items-center gap-2 text-sm text-[#991B1B] bg-[#FFF5F5] border border-[#F2C9C9] rounded-xl px-4 py-3">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-[#5A6E67] max-w-xl">
                  পরামর্শ: লক চালুর পরপরই “মোবাইল সংযোগ” ট্যাবে গিয়ে আপনার ফোনের প্রাইভেট ডিএনএস বা আইওএস প্রোফাইল সেট করে নিন।
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-xl bg-[#0F6A52] text-white text-sm font-semibold hover:bg-[#0B523F] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>{submitting ? 'লক সক্রিয় হচ্ছে...' : 'সময়-লক সক্রিয় করুন'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* One-time Guardian Code Modal */}
      {revealedCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1F1A]/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
            <div className="space-y-1.5">
              <h3 className="text-xl font-semibold text-[#0E1F1A]">এককালীন গার্ডিয়ান রিকভারি কোড</h3>
              <p className="text-sm text-[#5A6E67] leading-relaxed">
                এই কোডটি <strong>শুধুমাত্র একবারই</strong> দেখানো হচ্ছে। এটি আপনার বিশ্বস্ত বন্ধু বা
                অভিভাবকের কাছে পাঠিয়ে দিন এবং নিজের ফোন থেকে মুছে ফেলুন।
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F8F6] border border-[#CED9D4] px-4 py-3.5">
              <span className="font-mono text-xl font-semibold tracking-wider text-[#0E1F1A] tabular-nums">
                {revealedCode}
              </span>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-[#0E1F1A] text-white text-xs font-medium hover:bg-[#19332B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {codeCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{codeCopied ? 'কপি হয়েছে' : 'কপি করুন'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRevealedCode(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] transition-colors cursor-pointer"
            >
              আমি কোডটি নিরাপদে হস্তান্তর করেছি
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
