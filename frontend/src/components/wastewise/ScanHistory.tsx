import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Clock, Recycle } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

interface ScanItem {
  id: string;
  label: string;
  category: string;
  confidence: number;
  time: string;
}

// Category → color mapping (same as backend categories)
const categoryColors: Record<string, string> = {
  recyclable: 'bg-emerald-500',
  trash: 'bg-red-500',
  hazardous: 'bg-amber-500',
  organic: 'bg-lime-600',
  ewaste: 'bg-blue-500',
  general: 'bg-gray-500',
};

// Class name → first letter + color
const classColors: Record<string, string> = {
  Cardboard: 'bg-amber-700',
  Glass: 'bg-blue-500',
  Metal: 'bg-gray-400',
  Paper: 'bg-yellow-600',
  Plastic: 'bg-emerald-500',
  Trash: 'bg-red-500',
};

export default function ScanHistory() {
  const { t } = useLang();
  const [scans, setScans] = useState<ScanItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const currentUser = JSON.parse(localStorage.getItem('swachhscan_user') || '{}');
    const histUrl = new URL('http://localhost:8000/api/v1/history');
    if (currentUser?.email) histUrl.searchParams.append('email', currentUser.email);
    fetch(histUrl.toString())
      .then(r => r.json())
      .then(d => {
        if (d.success) setScans(d.history);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="w-full">
        <div className="flex items-center gap-2 mb-3 px-1">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{t('recentScans')}</h3>
        </div>
        <div className="flex gap-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="waste-card flex-shrink-0 w-28 h-24 animate-pulse bg-muted/50 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (scans.length === 0) {
    return (
      <div className="w-full">
        <div className="flex items-center gap-2 mb-3 px-1">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{t('recentScans')}</h3>
        </div>
        <div className="waste-card flex flex-col items-center gap-2 py-6 text-center">
          <Recycle className="w-8 h-8 text-muted-foreground/30" />
          <p className="text-xs text-muted-foreground">{t('noScansHistory')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{t('recentScans')}</h3>
        </div>
        <span className="text-[10px] text-muted-foreground font-mono">{scans.length} {t('fromDB')}</span>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
        {scans.map((item, i) => {
          const color = classColors[item.label] || categoryColors[item.category] || 'bg-primary';
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="waste-card flex-shrink-0 w-28 p-3 flex flex-col items-center gap-2 cursor-pointer"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
            >
              <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center text-white text-xs font-bold`}>
                {item.label.charAt(0)}
              </div>
              <span className="text-xs font-semibold text-center leading-tight">{item.label}</span>
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-muted-foreground">{item.time}</span>
                <span className="text-[9px] font-mono text-primary/70">{item.confidence}% {t('confLabel')}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
