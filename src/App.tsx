import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Lock, Search, Smartphone } from 'lucide-react';
import { CommitmentRecord, DnsLockConfig, DnsProviderId, LockMode, TabKey } from './types/shield';
import { getOrCreateDeviceId } from './utils/formatters';
import { VaultView } from './components/VaultView';
import { ConnectView } from './components/ConnectView';
import { TestView } from './components/TestView';
import { GuideView } from './components/GuideView';
import { OfflineIndicator } from './components/OfflineIndicator';

const NAV_ITEMS: Array<{ key: TabKey; labelBn: string; mobileLabelBn: string; icon: typeof Lock }> = [
  { key: 'vault', labelBn: 'সুরক্ষা ও লক', mobileLabelBn: 'সুরক্ষা', icon: Lock },
  { key: 'connect', labelBn: 'মোবাইল সংযোগ', mobileLabelBn: 'সংযোগ', icon: Smartphone },
  { key: 'test', labelBn: 'ব্লক পরীক্ষা', mobileLabelBn: 'পরীক্ষা', icon: Search },
  { key: 'guide', labelBn: 'সত্যতা ও গাইড', mobileLabelBn: 'গাইড', icon: BookOpen },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('vault');
  const [deviceId] = useState<string>(() => getOrCreateDeviceId());
  const [record, setRecord] = useState<CommitmentRecord | null>(null);
  const [dnsConfig, setDnsConfig] = useState<DnsLockConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverNow, setServerNow] = useState<number>(() => Date.now());
  const serverOffsetRef = useRef<number>(0);

  const refreshDnsConfig = useCallback(async () => {
    try {
      const resp = await fetch(`/api/dns/lock/${encodeURIComponent(deviceId)}`);
      if (!resp.ok) return;
      const data = (await resp.json()) as { now: number; config: DnsLockConfig | null };
      setDnsConfig(data.config);
    } catch {
      // Offline mode keeps last known state
    }
  }, [deviceId]);

  const syncWithServer = useCallback(async () => {
    try {
      const [statusResp, dnsResp] = await Promise.all([
        fetch(`/api/commitment/status/${encodeURIComponent(deviceId)}`),
        fetch(`/api/dns/lock/${encodeURIComponent(deviceId)}`),
      ]);
      if (statusResp.ok) {
        const data = (await statusResp.json()) as { now: number; record: CommitmentRecord | null };
        serverOffsetRef.current = data.now - Date.now();
        setServerNow(data.now);
        setRecord(data.record);
      }
      if (dnsResp.ok) {
        const dnsData = (await dnsResp.json()) as { now: number; config: DnsLockConfig | null };
        setDnsConfig(dnsData.config);
      }
    } catch {
      // Offline mode keeps last known state
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    syncWithServer();
  }, [syncWithServer]);

  // Live 1-second tick anchored to authoritative server UTC offset
  useEffect(() => {
    const id = setInterval(() => {
      const current = Date.now() + serverOffsetRef.current;
      setServerNow(current);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Re-sync with server every 30s to prevent any clock drift
  useEffect(() => {
    const id = setInterval(() => {
      syncWithServer();
    }, 30000);
    return () => clearInterval(id);
  }, [syncWithServer]);

  const handleNavigate = (tab: TabKey) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleActivateLock = async (payload: {
    durationMinutes: number;
    mode: LockMode;
    providerId: DnsProviderId;
    nextdnsId?: string;
    pledgeText: string;
    partnerName?: string;
  }): Promise<{ oneTimeGuardianCode: string | null }> => {
    const resp = await fetch('/api/commitment/lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId,
        ...payload,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error ?? 'লক সক্রিয় করা যায়নি।');
    }
    serverOffsetRef.current = data.now - Date.now();
    setServerNow(data.now);
    setRecord(data.record);
    return { oneTimeGuardianCode: data.oneTimeGuardianCode ?? null };
  };

  const handleAttemptUnlock = async (code?: string): Promise<{ ok: boolean; message: string }> => {
    try {
      const resp = await fetch('/api/commitment/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, code }),
      });
      const data = await resp.json();
      if (typeof data.now === 'number') {
        serverOffsetRef.current = data.now - Date.now();
        setServerNow(data.now);
      }
      if (data.record !== undefined) {
        setRecord(data.record);
      }
      if (!resp.ok || !data.unlocked) {
        return {
          ok: false,
          message: data.error ?? 'নির্ধারিত সময়ের আগে এই লক খোলা যাবে না।',
        };
      }
      return {
        ok: true,
        message: 'লক সফলভাবে সম্পন্ন ও আনলক হয়েছে।',
      };
    } catch {
      return {
        ok: false,
        message: 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।',
      };
    }
  };

  const handleAddCheckin = async (note: string) => {
    const resp = await fetch('/api/commitment/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId, note }),
    });
    const data = await resp.json();
    if (resp.ok && data.record) {
      setRecord(data.record);
      if (typeof data.now === 'number') {
        serverOffsetRef.current = data.now - Date.now();
        setServerNow(data.now);
      }
    }
  };

  const isLocked = Boolean(record?.active && serverNow < record.expiresAt);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F6F8F7] text-[#0E1F1A] flex flex-col">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E1E7E4]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('vault')}
            className="font-display text-xl font-bold tracking-tight text-[#0E1F1A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            নূর শিল্ড
          </button>

          {/* Zone 2: 4 clean single-line text nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="প্রধান মেনু">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavigate(item.key)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#0F6A52]' : 'text-[#4A5D57] hover:text-[#0E1F1A]'
                  }`}
                >
                  {item.labelBn}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[17px] sm:-bottom-[21px] h-[2px] bg-[#0F6A52]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={() => {
              handleNavigate('vault');
              setTimeout(() => {
                document.getElementById('vault-action-section')?.scrollIntoView({ behavior: 'smooth' });
              }, 80);
            }}
            className="min-h-[40px] px-4 rounded-xl bg-[#0F6A52] text-white text-xs sm:text-sm font-medium hover:bg-[#0B523F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLocked ? 'লক সক্রিয়' : 'লক চালু করুন'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-24 md:pb-14">
        {activeTab === 'vault' && (
          <VaultView
            record={record}
            serverNow={serverNow}
            loading={loading}
            onNavigate={handleNavigate}
            onActivateLock={handleActivateLock}
            onAttemptUnlock={handleAttemptUnlock}
            onAddCheckin={handleAddCheckin}
          />
        )}
        {activeTab === 'connect' && (
          <ConnectView
            deviceId={deviceId}
            dnsConfig={dnsConfig}
            onRefreshDnsConfig={refreshDnsConfig}
          />
        )}
        {activeTab === 'test' && <TestView deviceId={deviceId} />}
        {activeTab === 'guide' && <GuideView />}
      </main>

      {/* Clean Quiet Footer */}
      <footer className="hidden md:block border-t border-[#E1E7E4] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5A6E67]">
          <p>নূর শিল্ড — সুস্থ ও শালীন ডিজিটাল জীবনের জন্য ব্যক্তিগত সুরক্ষা সঙ্গী।</p>
          <p>সার্ভার-সিঙ্কড সময়-লক · ওপেন ফ্যামিলি ডিএনএস নির্দেশিকা</p>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E1E7E4] pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavigate(item.key)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-[#0F6A52]' : 'text-[#5A6E67]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium whitespace-nowrap">{item.mobileLabelBn}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
