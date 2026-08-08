import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Recycle } from 'lucide-react';
import BottomNav, { type TabId } from '@/components/wastewise/BottomNav';
import ScanPage from './ScanPage';
import MapPage from './MapPage';
import LiveMapPage from './LiveMapPage';
import DashboardPage from './DashboardPage';
import RewardsPage from './RewardsPage';
import SettingsPage from './SettingsPage';
import MultiScanPage from './MultiScanPage';
import BarcodePage from './BarcodePage';
import VoicePage from './VoicePage';
import LoginPage from './LoginPage';
import { LangProvider, useLang } from '@/lib/LangContext';
import { LangCode } from '@/lib/translations';
import { useBackgroundSync } from '@/lib/useBackgroundSync';

export type ExtendedTabId = TabId | 'multiscan' | 'barcode' | 'voice';

const pages: Record<ExtendedTabId, React.FC> = {
  scan: ScanPage,
  map: MapPage,
  live: LiveMapPage,
  dashboard: DashboardPage,
  rewards: RewardsPage,
  settings: SettingsPage,
  multiscan: MultiScanPage,
  barcode: BarcodePage,
  voice: VoicePage,
};

function AppContent({ tab, setTab }: { tab: ExtendedTabId; setTab: (t: ExtendedTabId) => void }) {
  const { t } = useLang();
  const Page = pages[tab];

  return (
    <div className="min-h-screen relative">
      <div className="noise-overlay" />

      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-background/80 backdrop-blur-xl border-b border-border"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center">
            <Recycle className="w-4 h-4 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-base font-display font-bold tracking-tight">{t('appName')}</h1>
            <p className="text-[9px] uppercase tracking-widest text-muted-foreground">{t('appSubtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-mono text-muted-foreground">{t('aiActive')}</span>
        </div>
      </motion.header>

      {/* Quick Tools Bar */}
      {tab === 'scan' && (
        <motion.div
          className="flex gap-2 px-4 py-2 overflow-x-auto scrollbar-hide"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {[
            { id: 'multiscan' as ExtendedTabId, label: t('multiObject'), desc: t('scan') },
            { id: 'barcode' as ExtendedTabId, label: t('barcode'), desc: 'Product scan' },
            { id: 'voice' as ExtendedTabId, label: t('voice'), desc: t('voiceSubtitle') },
          ].map(tool => (
            <motion.button
              key={tool.id}
              onClick={() => setTab(tool.id)}
              className="flex-shrink-0 waste-card px-4 py-2.5 flex flex-col items-start gap-0.5"
              whileTap={{ scale: 0.95 }}
            >
              <span className="text-sm font-semibold">{tool.label}</span>
              <span className="text-[10px] text-muted-foreground">{tool.desc}</span>
            </motion.button>
          ))}
        </motion.div>
      )}

      {/* Back button for sub-pages — simple, clean */}
      {['multiscan', 'barcode', 'voice'].includes(tab) && (
        <motion.button
          onClick={() => setTab('scan')}
          className="mx-4 mt-2 mb-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-xs text-muted-foreground font-medium w-fit"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          whileTap={{ scale: 0.95 }}
        >
          ← {t('backToScan')}
        </motion.button>
      )}


      {/* Page Content */}
      <main className="pt-2">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            <Page />
          </motion.div>
        </AnimatePresence>
      </main>

      <BottomNav
        active={tab === 'multiscan' || tab === 'barcode' || tab === 'voice' ? 'scan' : tab}
        onChange={(t) => setTab(t)}
      />
    </div>
  );
}

export default function Index() {
  useBackgroundSync();
  const [tab, setTab] = useState<ExtendedTabId>('scan');
  const [user, setUser] = useState<{name: string, email: string} | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('swachhscan_user');
    if (saved) setUser(JSON.parse(saved));
  }, []);

  useEffect(() => {
    document.documentElement.classList.add('dark');

    // Listen for global navigation events (e.g., from ScanResultCard "Find Nearest Bin")
    const handleNav = (e: any) => {
      if (e.detail?.tab) setTab(e.detail.tab);
    };
    window.addEventListener('app-navigate', handleNav);
    
    const handleLogout = () => {
      setUser(null);
    };
    window.addEventListener('app-logout', handleLogout);

    return () => {
      window.removeEventListener('app-navigate', handleNav);
      window.removeEventListener('app-logout', handleLogout);
    }
  }, []);

  if (!user) {
    return <LoginPage onLogin={(u) => {
        localStorage.setItem('swachhscan_user', JSON.stringify(u));
        setUser(u);
    }} />;
  }

  return (
    <LangProvider>
      <_IndexInner tab={tab} setTab={setTab} />
    </LangProvider>
  );
}

// Inner component so useLang() is inside LangProvider
function _IndexInner({ tab, setTab }: { tab: ExtendedTabId; setTab: (t: ExtendedTabId) => void }) {
  return <AppContent tab={tab} setTab={setTab} />;
}
