import { useState } from 'react';
import {
  CheckCircle2,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  RotateCcw,
} from 'lucide-react';
import { DnsTestResult } from '../types/shield';
import { SAMPLE_BLOCK_TEST_DOMAINS } from '../data/dnsProviders';
import { toBnDigits } from '../utils/formatters';

const DEMO_BLOCKED_KEYWORDS = [
  'porn',
  'xxx',
  'sex',
  'adult',
  'nsfw',
  'nude',
  'hentai',
  'xnxx',
  'xvideos',
  'onlyfans',
  'অশ্লীল',
  'পর্ন',
];

interface TestViewProps {
  deviceId: string;
}

export function TestView({ deviceId }: TestViewProps) {
  const [domainInput, setDomainInput] = useState('www.google.com');
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DnsTestResult | null>(null);

  // Blocked search screen simulator
  const [searchQuery, setSearchQuery] = useState('');
  const [searchState, setSearchState] = useState<'idle' | 'blocked' | 'safe'>('idle');

  const runDnsTest = async (targetDomain?: string) => {
    const query = (targetDomain ?? domainInput).trim();
    if (!query) {
      setError('পরীক্ষা করার জন্য একটি ডোমেইন নাম লিখুন।');
      return;
    }

    setError('');
    setTesting(true);
    try {
      const resp = await fetch('/api/dns/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: query, deviceId }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error ?? 'ডিএনএস পরীক্ষা ব্যর্থ হয়েছে।');
        setResult(null);
        return;
      }
      setResult(data as DnsTestResult);
    } catch {
      setError('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
    } finally {
      setTesting(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runDnsTest();
  };

  const handleSimulatedSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const isBlocked = DEMO_BLOCKED_KEYWORDS.some((kw) => q.includes(kw));
    setSearchState(isBlocked ? 'blocked' : 'safe');
  };

  return (
    <div className="space-y-8">
      {/* Live DoH Filter Test */}
      <section className="bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#0F6A52]">সরাসরি ডিএনএস-ওভার-এইচটিটিপিএস যাচাই</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0E1F1A] leading-tight">
            ফ্যামিলি ডিএনএস ফিল্টার আসলেই কাজ করছে কিনা পরীক্ষা করুন
          </h1>
          <p className="text-sm sm:text-[15px] text-[#4A5D57] leading-relaxed">
            যেকোনো ডোমেইন নাম লিখে যাচাই করুন অ্যাডগার্ড ফ্যামিলি ও ক্লাউডফ্লেয়ার ফ্যামিলি (1.1.1.3)
            সার্ভার সেটি ব্লক করে নাকি SafeSearch / Restricted Mode চালু করে।
          </p>
        </div>

        <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="যেমন: www.google.com অথবা www.youtube.com"
            className="flex-1 min-h-[48px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-4 font-mono text-sm text-[#0E1F1A] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
          />
          <button
            type="submit"
            disabled={testing}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>{testing ? 'যাচাই চলছে...' : 'লাইভ পরীক্ষা করুন'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#5A6E67] mr-1">দ্রুত নমুনা:</span>
          {SAMPLE_BLOCK_TEST_DOMAINS.map((sample) => (
            <button
              key={sample.domain}
              type="button"
              onClick={() => {
                setDomainInput(sample.domain);
                runDnsTest(sample.domain);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8E1DD] bg-[#F6F8F7] text-xs font-medium text-[#1E302A] hover:bg-[#EBF1EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {sample.labelBn}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-[#FFF5F5] border border-[#F2C9C9] px-4 py-3 text-sm text-[#991B1B]">
            {error}
          </div>
        )}

        {result && (
          <div className="pt-4 border-t border-[#E6ECE9] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A6E67]">
              <span>
                পরীক্ষিত ডোমেইন: <strong className="font-mono text-[#0E1F1A]">{result.domain}</strong>
              </span>
              <span className="tabular-nums">সরাসরি HTTPS DNS রেজোলিউশন</span>
            </div>

            <div className="divide-y divide-[#E6ECE9] border border-[#E1E7E4] rounded-xl overflow-hidden">
              {result.checks.map((check) => {
                const isBlocked = check.verdict === 'blocked';
                const isSafeSearch = check.verdict === 'safesearch';
                const isAllowed = check.verdict === 'allowed';

                return (
                  <div
                    key={check.providerId}
                    className="p-4 sm:p-5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2">
                        {isBlocked && <ShieldX className="w-5 h-5 text-[#B91C1C] shrink-0" />}
                        {isSafeSearch && <ShieldCheck className="w-5 h-5 text-[#0F6A52] shrink-0" />}
                        {isAllowed && <CheckCircle2 className="w-5 h-5 text-[#4A5D57] shrink-0" />}
                        {check.verdict === 'error' && (
                          <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0" />
                        )}
                        <h3 className="text-sm font-semibold text-[#0E1F1A]">{check.providerNameBn}</h3>
                      </div>
                      <p className="text-xs sm:text-sm text-[#4A5D57] leading-relaxed">{check.detailBn}</p>
                      {check.answers.length > 0 && (
                        <p className="font-mono text-xs text-[#647870] break-all">
                          উত্তর: {check.answers.join(' , ')}
                        </p>
                      )}
                    </div>

                    <div className="flex sm:flex-col sm:items-end justify-between gap-1 shrink-0 text-right">
                      <span
                        className={`text-sm font-semibold ${
                          isBlocked
                            ? 'text-[#B91C1C]'
                            : isSafeSearch
                              ? 'text-[#0F6A52]'
                              : check.verdict === 'error'
                                ? 'text-[#B45309]'
                                : 'text-[#1E302A]'
                        }`}
                      >
                        {isBlocked
                          ? 'ব্লক করা হয়েছে'
                          : isSafeSearch
                            ? 'SafeSearch লক'
                            : check.verdict === 'error'
                              ? 'সংযোগ ত্রুটি'
                              : 'অনুমোদিত'}
                      </span>
                      {check.latencyMs > 0 && (
                        <span className="font-mono text-xs text-[#647870] tabular-nums">
                          {toBnDigits(check.latencyMs)} ms · RCODE {check.rcode}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Blocked Search Screen Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#0F6A52]">সার্চ ব্লক প্রিভিউ</p>
            <h2 className="text-xl font-semibold text-[#0E1F1A]">
              কেউ অশ্লীল শব্দ সার্চ করলে যা দেখাবে
            </h2>
            <p className="text-sm text-[#4A5D57] leading-relaxed">
              নেটিভ ফিল্টার ও সেফসার্চ যুক্ত থাকলে ক্ষতিকর সার্চের বিপরীতে ফলাফল না দেখিয়ে এই ধরনের
              শান্ত, দৃঢ় ও সতর্কতামূলক ব্লক স্ক্রিন প্রদর্শিত হয়।
            </p>
          </div>

          <form onSubmit={handleSimulatedSearch} className="space-y-3">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নমুনা শব্দ লিখুন (যেমন: adult বা বই)"
              className="w-full min-h-[44px] rounded-xl border border-[#CED9D4] bg-[#F9FBFA] px-4 text-sm text-[#0E1F1A] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F6A52]/30 focus:border-[#0F6A52]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#0E1F1A] text-white text-sm font-medium hover:bg-[#19332B] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>সার্চ পরীক্ষা করুন</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('adult');
                  setSearchState('blocked');
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[#CED9D4] bg-white text-sm font-medium text-[#1E302A] hover:bg-[#EFF4F2] cursor-pointer"
              >
                ব্লক স্ক্রিন দেখুন
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-[#E1E7E4] bg-[#0E1F1A] text-white p-6 sm:p-10 flex flex-col justify-center items-center text-center min-h-[280px]">
          {searchState === 'blocked' ? (
            <div className="max-w-md space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#B91C1C]/20 border border-[#FCA5A5]/30 flex items-center justify-center">
                <ShieldX className="w-7 h-7 text-[#FCA5A5]" />
              </div>
              <h3 className="text-2xl font-bold tracking-tight">এই অনুরোধটি ব্লক করা হয়েছে</h3>
              <p className="text-sm text-white/80 leading-relaxed">
                নূর শিল্ড সুরক্ষা সক্রিয় রয়েছে। ক্ষতিকর বা অশ্লীল কনটেন্ট আপনার প্রতিশ্রুতির পরিপন্থী —
                কয়েক সেকেন্ড শ্বাস নিন এবং সুস্থ ও উপকারী কাজে ফিরে যান।
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchState('idle');
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-white text-[#0E1F1A] text-sm font-medium hover:bg-[#ECF6F2] transition-colors cursor-pointer mt-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>নিরাপদ স্থানে ফিরে যান</span>
              </button>
            </div>
          ) : searchState === 'safe' ? (
            <div className="max-w-md space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#0F6A52]/40 border border-[#6EE7B7]/30 flex items-center justify-center">
                <ShieldCheck className="w-7 h-7 text-[#6EE7B7]" />
              </div>
              <h3 className="text-xl font-semibold">নিরাপদ অনুসন্ধান অনুমোদিত</h3>
              <p className="text-sm text-white/80 leading-relaxed">
                “{searchQuery}” — এতে কোনো ক্ষতিকর শব্দ পাওয়া যায়নি। SafeSearch চালু অবস্থায় ফলাফল প্রদর্শিত হবে।
              </p>
            </div>
          ) : (
            <div className="max-w-md space-y-3">
              <ShieldCheck className="w-10 h-10 mx-auto text-[#A7F3D0]" />
              <h3 className="text-lg font-semibold">সুরক্ষা স্ক্রিন প্রিভিউ</h3>
              <p className="text-sm text-white/75 leading-relaxed">
                বাম পাশে “adult” বা “অশ্লীল” লিখে সার্চ করে দেখুন সুরক্ষা ব্লক স্ক্রিনটি কেমন দেখাবে।
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
