import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Award, TrendingUp, TrendingDown, Gift } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

const leaderboard = [
  { rank: 1, name: 'Priya S.', points: 2480, delta: 'up' },
  { rank: 2, name: 'Arjun K.', points: 2210, delta: 'up' },
  { rank: 3, name: 'You', points: 0, delta: 'up' }, // will be replaced by real points
  { rank: 4, name: 'Meera R.', points: 1650, delta: 'up' },
  { rank: 5, name: 'Ravi D.', points: 1520, delta: 'down' },
];

const rewardCatalog = [
  { name: '10% off at GreenCart', points: 200, emoji: '🛒' },
  { name: 'Plant a Tree via SankalpTaru', points: 500, emoji: '🌳' },
  { name: 'BMTC Bus Pass (1 day)', points: 750, emoji: '🚌' },
  { name: 'Namma Metro Pass (1 day)', points: 1000, emoji: '🚇' },
];

export default function RewardsPage() {
  const { t } = useLang();
  const [scansToday, setScansToday] = useState(0);
  const [totalScans, setTotalScans] = useState(0);
  const [kgDiverted, setKgDiverted] = useState(0);
  const [redeemedItems, setRedeemedItems] = useState<string[]>([]);

  // Points = 10 per scan + 5 bonus per recycled kg
  const userPoints = Math.round(totalScans * 10 + kgDiverted * 5);
  const nextTier = 500;
  const progress = Math.min((userPoints / nextTier) * 100, 100);
  const tierRadius = 50;
  const circumference = 2 * Math.PI * tierRadius;
  const offset = circumference - (progress / 100) * circumference;
  const tier = userPoints >= 1000 ? 'Gold 🥇' : userPoints >= 500 ? 'Silver 🥈' : 'Bronze 🥉';

  // Compute badges based on REAL stats
  const badges = [
    { name: t('badge_firstScan'), emoji: '📸', unlocked: totalScans >= 1 },
    { name: t('badge_5scans'), emoji: '🔍', unlocked: totalScans >= 5 },
    { name: t('badge_10scans'), emoji: '🏅', unlocked: totalScans >= 10 },
    { name: t('badge_1kg'), emoji: '♻️', unlocked: kgDiverted >= 1 },
    { name: t('badge_5kg'), emoji: '🌿', unlocked: kgDiverted >= 5 },
    { name: t('badge_100pts'), emoji: '🏆', unlocked: userPoints >= 100 },
  ];

  useEffect(() => {
    const currentUser = JSON.parse(localStorage.getItem('swachhscan_user') || '{}');
    const url = new URL('http://localhost:8000/api/v1/stats');
    if (currentUser?.email) {
      url.searchParams.append('email', currentUser.email);
    }
    fetch(url.toString())
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          setScansToday(d.scans_today || 0);
          // Approximate total scans by composition sum
          const total = (d.composition || []).reduce((sum: number, c: any) => sum + c.value, 0);
          setTotalScans(total);
          setKgDiverted(Number((d.kg_diverted || 0).toFixed(1)));
        }
      })
      .catch(() => {/* offline */});
  }, []);

  // Update leaderboard with real user score
  const liveLeaderboard = leaderboard.map(u => u.name === 'You' ? { ...u, points: userPoints } : u)
    .sort((a, b) => b.points - a.points)
    .map((u, i) => ({ ...u, rank: i + 1 }));

  return (
    <div className="px-4 pb-24 pt-2 space-y-5 max-w-md mx-auto">
      {/* Profile Card with REAL stats */}
      <motion.div
        className="waste-card flex items-center gap-4"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center text-primary-foreground text-2xl font-bold font-display">
          ♻️
        </div>
        <div className="flex-1">
          <h2 className="font-display font-bold text-lg">{JSON.parse(localStorage.getItem('swachhscan_user') || '{}')?.name || 'SwachhScan User'}</h2>
          <p className="text-xs text-muted-foreground">Global Citizen · {tier}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{totalScans} total scans · {kgDiverted.toFixed(1)} kg diverted</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold font-display text-primary">{userPoints.toLocaleString()}</div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider">{t('greenPoints')}</div>
        </div>
      </motion.div>

      {/* Tier Progress */}
      <motion.div className="waste-card flex items-center gap-5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <svg width={120} height={120} className="-rotate-90">
          <circle cx={60} cy={60} r={tierRadius} stroke="hsl(var(--muted))" strokeWidth={8} fill="none" />
          <circle
            cx={60} cy={60} r={tierRadius}
            stroke="hsl(var(--primary))"
            strokeWidth={8} fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 1s', filter: 'drop-shadow(0 0 4px hsl(var(--accent)))' }}
          />
        </svg>
        <div>
          <p className="text-sm font-semibold">{tier} → {userPoints >= 1000 ? 'Platinum 💎' : userPoints >= 500 ? 'Gold 🥇' : 'Silver 🥈'}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{Math.max(0, nextTier - userPoints)} {t('pointsToNextTier')}</p>
          <div className="mt-2 h-2 w-36 bg-muted rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-primary rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 1 }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">{t('earnPts')}</p>
        </div>
      </motion.div>

      {/* Badges — real unlock conditions */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t('achievements')}</h3>
        <div className="grid grid-cols-3 gap-3">
          {badges.map((b, i) => (
            <motion.div
              key={b.name}
              className={`waste-card flex flex-col items-center gap-2 py-4 relative ${!b.unlocked ? 'opacity-35 grayscale' : ''}`}
              whileHover={b.unlocked ? { scale: 1.05 } : {}}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: b.unlocked ? 1 : 0.35, scale: 1 }}
              transition={{ delay: i * 0.06 }}
            >
              {b.unlocked && (
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full flex items-center justify-center">
                  <span className="text-[8px] text-white font-bold">✓</span>
                </div>
              )}
              <span className="text-2xl">{b.emoji}</span>
              <span className="text-[10px] text-center font-medium leading-tight">{b.name}</span>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Leaderboard — "You" uses real points */}
      <motion.div className="waste-card space-y-3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t('wardLeaderboard')}</h3>
        </div>
        {liveLeaderboard.map(u => (
          <div key={u.rank} className={`flex items-center gap-3 py-2 border-b border-border last:border-0 ${u.name === 'You' ? 'bg-primary/5 rounded-lg px-2 -mx-2' : ''}`}>
            <span className="w-6 text-sm font-bold text-muted-foreground">#{u.rank}</span>
            <span className={`flex-1 text-sm font-medium ${u.name === 'You' ? 'text-primary font-bold' : ''}`}>{u.name}</span>
            <span className="text-sm font-mono font-semibold">{u.points.toLocaleString()}</span>
            {u.delta === 'up'
              ? <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              : <TrendingDown className="w-3.5 h-3.5 text-red-400" />
            }
          </div>
        ))}
      </motion.div>

      {/* Rewards Catalog */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Gift className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t('redeemRewards')}</h3>
        </div>
        {rewardCatalog.map(r => {
          const canRedeem = userPoints >= r.points;
          const redeemed = redeemedItems.includes(r.name);
          return (
            <motion.div key={r.name} className="waste-card flex items-center gap-4" whileHover={{ scale: 1.02 }}>
              <span className="text-2xl">{r.emoji}</span>
              <div className="flex-1">
                <p className="text-sm font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">{r.points} {t('greenPoints')}</p>
              </div>
              <motion.button
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  redeemed ? 'bg-emerald-500/20 text-emerald-400' :
                  canRedeem ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground opacity-50'
                }`}
                whileTap={canRedeem && !redeemed ? { scale: 0.95 } : {}}
                onClick={() => {
                  if (canRedeem && !redeemed) {
                    setRedeemedItems(prev => [...prev, r.name]);
                    alert(`✅ ${r.name} redeemed! Check your email for the code.`);
                  }
                }}
                disabled={!canRedeem || redeemed}
              >
                {redeemed ? '✅ Done' : t('redeem')}
              </motion.button>
            </motion.div>
          );
        })}
        {userPoints === 0 && (
          <p className="text-xs text-center text-muted-foreground mt-2">
            Start scanning waste to earn Green Points!
          </p>
        )}
      </div>
    </div>
  );
}
