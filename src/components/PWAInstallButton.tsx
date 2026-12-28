import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'secondary';
}

export function PWAInstallButton({ variant = 'secondary' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseClasses =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F6A52] text-white text-sm font-medium hover:bg-[#0B523F] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#CED9D4] bg-white text-[#0E1F1A] text-sm font-medium hover:bg-[#EFF4F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClasses}>
        <Download className="w-4 h-4 shrink-0" />
        <span>অ্যাপ ইনস্টল করুন</span>
      </button>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setShowGuide(true)} className={baseClasses}>
        <Download className="w-4 h-4 shrink-0" />
        <span>{isIOS ? 'আইফোনে ইনস্টল' : 'হোম স্ক্রিনে রাখুন'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1F1A]/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E1E7E4] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-guide-title" className="text-lg font-semibold text-[#0E1F1A]">
                মোবাইলে নূর শিল্ড ইনস্টল করুন
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] -mt-2 -mr-2 flex items-center justify-center rounded-xl text-[#5A6E67] hover:bg-[#F1F5F3] transition-colors cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-[#1E302A] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5">০১.</span>
                  <span>
                    সাফারি ব্রাউজারের নিচে <Share className="inline w-4 h-4 mx-0.5 text-[#0F6A52]" />{' '}
                    <strong>Share</strong> আইকনে ট্যাপ করুন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5">০২.</span>
                  <span>
                    নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5">০৩.</span>
                  <span>
                    উপরের ডানে <strong>Add</strong> চাপলে এটি অ্যাপের মতো আপনার আইফোনে সেট হয়ে যাবে।
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-[#1E302A] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5">০১.</span>
                  <span>ক্রোম বা এজ ব্রাউজারের মেনু (⋮) আইকনে ট্যাপ করুন।</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5">০২.</span>
                  <span>
                    <strong>Install app</strong> অথবা <strong>Add to Home screen</strong> বেছে নিন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5">০৩.</span>
                  <span>ইনস্টল হয়ে গেলে অফলাইনেও প্রতিশ্রুতি ট্র্যাকার ও গাইড দেখতে পারবেন।</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#0E1F1A] text-white text-sm font-medium hover:bg-[#19332B] transition-colors cursor-pointer"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
}
