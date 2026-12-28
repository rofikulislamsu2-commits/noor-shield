import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { HARDENING_CHECKLIST } from '../data/dnsProviders';
import { loadCheckedHardening, saveCheckedHardening, toBnDigits } from '../utils/formatters';

export function GuideView() {
  const [checkedIds, setCheckedIds] = useState<string[]>(() => loadCheckedHardening());
  const [expandedId, setExpandedId] = useState<string>(HARDENING_CHECKLIST[0].id);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      saveCheckedHardening(next);
      return next;
    });
  };

  const progress = Math.round((checkedIds.length / HARDENING_CHECKLIST.length) * 100);

  return (
    <div className="space-y-8">
      {/* Honest Answer */}
      <section className="bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-medium text-[#0F6A52]">কারিগরি সত্যতা ও বাস্তব সমাধান</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0E1F1A] leading-tight">
            নিজেও বন্ধ করা যাবে না — এমন অ্যাপ তৈরি করা কি সত্যিই সম্ভব?
          </h1>
          <p className="text-[15px] text-[#3C504A] leading-relaxed">
            <strong>সংক্ষিপ্ত উত্তর: হ্যাঁ, অনেকটাই সম্ভব — তবে শুধু একটি ওয়েব অ্যাপ দিয়ে নয়।</strong>{' '}
            কাহাফ গার্ডের মতো শক্তিশালী সুরক্ষার জন্য মোবাইল অপারেটিং সিস্টেম (Android / iOS) এর নিজস্ব
            নেটওয়ার্ক ও অ্যাডমিন অনুমতি ব্যবহার করতে হয়। নিচে তিনটি স্তরের বাস্তব ক্ষমতা স্পষ্টভাবে দেওয়া হলো:
          </p>
        </div>

        <div className="overflow-x-auto border border-[#E1E7E4] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-[#F6F8F7] text-[#3C504A] text-xs font-semibold">
              <tr>
                <th className="py-3.5 px-4 border-b border-[#E1E7E4] whitespace-nowrap">সুরক্ষার স্তর</th>
                <th className="py-3.5 px-4 border-b border-[#E1E7E4]">কীভাবে কাজ করে</th>
                <th className="py-3.5 px-4 border-b border-[#E1E7E4]">নিজে বন্ধ করা রোধ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F0] text-[#1E302A]">
              <tr>
                <td className="py-4 px-4 font-semibold align-top whitespace-nowrap">১. নূর শিল্ড ওয়েব অ্যাপ (এখনই)</td>
                <td className="py-4 px-4 align-top leading-relaxed">
                  সার্ভার-নিয়ন্ত্রিত সময়-লক, এককালীন গার্ডিয়ান কোড, আইফোন .mobileconfig প্রোফাইল তৈরি, লাইভ ডিএনএস পরীক্ষা ও দৈনিক চেক-ইন।
                </td>
                <td className="py-4 px-4 align-top leading-relaxed text-[#4A5D57]">
                  অ্যাপের ভেতরের লক মেয়াদের আগে খোলা যায় না; তবে ফোনের মূল সেটিংস বদলানো ঠেকাতে নিচের ২ বা ৩ নম্বর স্তর দরকার।
                </td>
              </tr>
              <tr>
                <td className="py-4 px-4 font-semibold align-top whitespace-nowrap">২. ডিএনএস + স্ক্রিন টাইম লক</td>
                <td className="py-4 px-4 align-top leading-relaxed">
                  অ্যান্ড্রয়েডে Private DNS ও আইফোনে .mobileconfig ইনস্টল করলে সব ব্রাউজার, ইনকগনিটো ও অ্যাপে অশ্লীল সাইট ও সেফসার্চ ব্লক হয়।
                </td>
                <td className="py-4 px-4 align-top leading-relaxed text-[#0F6A52] font-medium">
                  Settings অ্যাপে অন্যের পাসকোড (Family Link / Screen Time) লাগালে নিজে বন্ধ করা যায় না।
                </td>
              </tr>
              <tr>
                <td className="py-4 px-4 font-semibold align-top whitespace-nowrap">৩. কাহাফ গার্ড জাতীয় নেটিভ APK</td>
                <td className="py-4 px-4 align-top leading-relaxed">
                  Kotlin দিয়ে Android VpnService (DNS ফিল্টার), Accessibility Service (কিওয়ার্ড/অ্যাপ ব্লক) ও Device Admin একত্রে কাজ করে।
                </td>
                <td className="py-4 px-4 align-top leading-relaxed text-[#0F6A52] font-medium">
                  সর্বোচ্চ শক্তিশালী — আনইনস্টল ও সময়-লক বাইপাস রোধ করা যায়।
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Hardening Checklist */}
      <section className="bg-white border border-[#E1E7E4] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6ECE9]">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-[#0E1F1A]">
              ধাপে ধাপে অপ্রতিরোধ্য সুরক্ষা চেকলিস্ট
            </h2>
            <p className="text-sm text-[#5A6E67]">
              যত বেশি স্তর চালু করবেন, প্রলোভনের মুহূর্তে বাইপাস করা ততই কঠিন হবে।
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <p className="font-mono text-xl font-semibold text-[#0F6A52] tabular-nums">
              {toBnDigits(checkedIds.length)} / {toBnDigits(HARDENING_CHECKLIST.length)} সম্পন্ন
            </p>
            <p className="text-xs text-[#5A6E67] tabular-nums">{toBnDigits(progress)}% প্রস্তুতি</p>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-[#EDF2F0] overflow-hidden">
          <div
            className="h-full bg-[#0F6A52] transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${progress / 100})` }}
          />
        </div>

        <div className="divide-y divide-[#E6ECE9] border border-[#E1E7E4] rounded-xl overflow-hidden">
          {HARDENING_CHECKLIST.map((item) => {
            const isChecked = checkedIds.includes(item.id);
            const isExpanded = expandedId === item.id;
            return (
              <div key={item.id} className="bg-white">
                <div className="flex items-start gap-3 p-4 sm:p-5">
                  <button
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    aria-label={isChecked ? 'অসম্পূর্ণ করুন' : 'সম্পন্ন হিসেবে চিহ্নিত করুন'}
                    className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      isChecked
                        ? 'bg-[#0F6A52] border-[#0F6A52] text-white'
                        : 'bg-white border-[#B8CBC3] hover:border-[#0F6A52]'
                    }`}
                  >
                    {isChecked && <Check className="w-4 h-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? '' : item.id)}
                    className="flex-1 text-left flex items-start justify-between gap-4 cursor-pointer min-w-0"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[#5A6E67]">{item.strengthLabelBn}</p>
                      <h3
                        className={`text-sm sm:text-base font-semibold leading-snug ${
                          isChecked ? 'text-[#0F6A52]' : 'text-[#0E1F1A]'
                        }`}
                      >
                        {item.titleBn}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4A5D57] leading-relaxed">
                        {item.descriptionBn}
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-[#647870] shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#647870] shrink-0 mt-1" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pl-13 sm:pl-14 space-y-2">
                    <ul className="space-y-2 text-xs sm:text-sm text-[#1E302A] leading-relaxed bg-[#F6F8F7] rounded-xl p-4 border border-[#E6ECE9]">
                      {item.stepsBn.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="font-mono text-xs font-semibold text-[#0F6A52] pt-0.5 shrink-0">
                            {toBnDigits(idx + 1)}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Native Kahf-Guard-Style Architecture Roadmap */}
      <section className="bg-[#0E1F1A] text-white rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-[#6EE7B7] shrink-0" />
          <h2 className="text-xl font-semibold">
            আপনি যদি নিজস্ব Android নেটিভ অ্যাপ (কাহাফ গার্ডের মতো) বানাতে চান
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
          <div className="rounded-xl bg-white/8 border border-white/12 p-5 space-y-2">
            <p className="font-mono text-xs text-[#A7F3D0]">ধাপ ০১</p>
            <h3 className="text-base font-semibold">Local VPN + DoH ব্লকার</h3>
            <p className="text-sm text-white/80 leading-relaxed">
              Kotlin দিয়ে Android VpnService তৈরি করে সব ডিএনএস রিকোয়েস্ট আপনার ফ্যামিলি ফিল্টার সার্ভারে রাউট করতে হবে, যাতে যেকোনো অ্যাপে অশ্লীল ডোমেইন ব্লক হয়।
            </p>
          </div>
          <div className="rounded-xl bg-white/8 border border-white/12 p-5 space-y-2">
            <p className="font-mono text-xs text-[#A7F3D0]">ধাপ ০২</p>
            <h3 className="text-base font-semibold">Accessibility ও Device Admin</h3>
            <p className="text-sm text-white/80 leading-relaxed">
              ব্রাউজারের সার্চ বক্সে অশ্লীল শব্দ শনাক্ত করলে সঙ্গে সঙ্গে ব্লক স্ক্রিন দেখানো এবং অ্যাপ আনইনস্টল ও VPN বন্ধ করার চেষ্টা রোধ করা।
            </p>
          </div>
          <div className="rounded-xl bg-white/8 border border-white/12 p-5 space-y-2">
            <p className="font-mono text-xs text-[#A7F3D0]">ধাপ ০৩</p>
            <h3 className="text-base font-semibold">ক্লাউড সময়-লক API</h3>
            <p className="text-sm text-white/80 leading-relaxed">
              এই নূর শিল্ড সার্ভারের মতোই কেন্দ্রীয় API দিয়ে সময়সীমা যাচাই করা — যেন ফোন রিবুট বা তারিখ বদলালেও নির্ধারিত সময়ের আগে লক খোলা না যায়।
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
