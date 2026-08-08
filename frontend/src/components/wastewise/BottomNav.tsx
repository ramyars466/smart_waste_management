import { motion } from 'framer-motion';
import { Camera, Map, BarChart3, Gift, Settings, Globe } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

export type TabId = 'scan' | 'map' | 'live' | 'dashboard' | 'rewards' | 'settings';

const TAB_KEYS: { id: TabId; key: string; icon: typeof Camera }[] = [
  { id: 'scan',      key: 'scan',      icon: Camera },
  { id: 'map',       key: 'map',       icon: Map },
  { id: 'live',      key: 'live',      icon: Globe },
  { id: 'dashboard', key: 'dashboard', icon: BarChart3 },
  { id: 'rewards',   key: 'rewards',   icon: Gift },
  { id: 'settings',  key: 'settings',  icon: Settings },
];

interface BottomNavProps {
  active: TabId;
  onChange: (tab: TabId) => void;
}

export default function BottomNav({ active, onChange }: BottomNavProps) {
  const { t } = useLang();

  return (
    <nav className="bottom-nav h-16 px-2" aria-label="Main navigation">
      {TAB_KEYS.map(tab => {
        const Icon = tab.icon;
        const isActive = active === tab.id;
        return (
          <motion.button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-2 px-3 min-w-[56px] rounded-xl transition-colors duration-200 ${
              isActive ? 'text-primary' : 'text-muted-foreground'
            }`}
            whileTap={{ scale: 0.9 }}
            aria-label={t(tab.key)}
            aria-current={isActive ? 'page' : undefined}
          >
            {isActive && (
              <motion.div
                layoutId="nav-indicator"
                className="absolute -top-1 w-8 h-1 rounded-full bg-primary"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
            <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 1.8} />
            <span className="text-[10px] font-medium tracking-wide">{t(tab.key)}</span>
          </motion.button>
        );
      })}
    </nav>
  );
}
