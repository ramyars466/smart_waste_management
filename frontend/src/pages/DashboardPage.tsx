import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Recycle, TrendingUp, AlertTriangle, Download, Leaf } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

interface CompositionItem { label: string; value: number; }

const COLORS = ['#10b981', '#f97316', '#3b82f6', '#84cc16', '#8b5cf6', '#ef4444'];

const defaultComposition: CompositionItem[] = [
  { label: 'Plastic', value: 0 },
  { label: 'Paper', value: 0 },
  { label: 'Glass', value: 0 },
  { label: 'Metal', value: 0 },
  { label: 'Cardboard', value: 0 },
  { label: 'Trash', value: 0 },
];

const hazardousReports = [
  { ward: 'Electronic City', type: 'batteryEwaste', count: 12, last: 2 },
  { ward: 'Peenya Industrial Area', type: 'chemicalWaste', count: 8, last: 5 },
];

export default function DashboardPage() {
  const { t } = useLang();
  const [scansToday, setScansToday] = useState(0);
  const [kgDiverted, setKgDiverted] = useState(0);
  const [topWaste, setTopWaste] = useState('—');
  const [composition, setComposition] = useState<CompositionItem[]>(defaultComposition);
  const [backendOnline, setBackendOnline] = useState(false);
  const [loading, setLoading] = useState(true);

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
          setKgDiverted(Number((d.kg_diverted || 0).toFixed(1)));
          const comp: CompositionItem[] = d.composition || [];
          if (comp.length > 0) {
            const sorted = [...comp].sort((a, b) => b.value - a.value);
            setTopWaste(sorted[0].label);
            setComposition(comp);
          }
          setBackendOnline(true);
        }
        setLoading(false);
      })
      .catch(() => {
        setBackendOnline(false);
        setLoading(false);
      });
  }, []);

  const stats = [
    { label: t('scansToday'), value: scansToday.toString(), icon: BarChart3, color: 'text-primary', bg: 'bg-primary/10' },
    { label: t('kgDiverted'), value: kgDiverted.toFixed(1), icon: Recycle, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
    { label: t('topWaste'), value: topWaste, icon: TrendingUp, color: 'text-amber-500', bg: 'bg-amber-500/10' },
    { label: t('aiActive'), value: backendOnline ? '✅ Online' : '❌ Offline', icon: Leaf, color: backendOnline ? 'text-emerald-400' : 'text-red-400', bg: backendOnline ? 'bg-emerald-500/10' : 'bg-red-500/10' },
  ];

  const totalScans = composition.reduce((s, c) => s + c.value, 0);

  // ---- Export to CSV ----
  const handleExport = async () => {
    try {
      const currentUser = JSON.parse(localStorage.getItem('swachhscan_user') || '{}');
      const histUrl = new URL('http://localhost:8000/api/v1/history');
      if (currentUser?.email) histUrl.searchParams.append('email', currentUser.email);
      const res = await fetch(histUrl.toString());
      const data = await res.json();

      let csvContent = '';
      const now = new Date().toLocaleString();

      if (data.success && data.history?.length > 0) {
        // Build CSV from real scan history
        const headers = ['#', 'Timestamp', 'Waste Class', 'Category', 'Confidence (%)', 'Recommended Bin', 'Est. Kg Diverted'];
        const BIN_MAP: Record<string, string> = {
          Plastic: 'Blue Bin', Paper: 'Blue Bin', Cardboard: 'Blue Bin', Metal: 'Blue Bin',
          Glass: 'Green Bin', Organic: 'Brown Bin', Trash: 'Black Bin',
        };
        const rows = data.history.map((item: any, i: number) => [
          i + 1,
          item.time || 'N/A',
          item.label || 'Unknown',
          item.category || 'general',
          item.confidence || '0',
          BIN_MAP[item.label] || 'Black Bin',
          (0.15 * (item.confidence / 100)).toFixed(3),
        ]);

        // Summary rows at the bottom
        const summary = [
          [], // blank line
          ['=== SUMMARY ==='],
          ['Generated On', now],
          ['Total Scans', data.history.length],
          ['Kg Diverted', kgDiverted.toFixed(2)],
          ['AI Backend', backendOnline ? 'Online' : 'Offline'],
          [], // blank line
          ['=== WASTE COMPOSITION ==='],
          ['Type', 'Count', '% Share'],
          ...composition.filter(c => c.value > 0).map(c => [
            c.label,
            c.value,
            totalScans > 0 ? ((c.value / totalScans) * 100).toFixed(1) + '%' : '0%',
          ]),
        ];

        const toCSVRow = (row: any[]) =>
          row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',');

        csvContent = [
          toCSVRow(headers),
          ...rows.map(toCSVRow),
          ...summary.map(toCSVRow),
        ].join('\n');

      } else {
        // No DB history: export composition + stats only
        const headers = ['Waste Type', 'Scan Count', '% Share', 'Recommended Bin'];
        const BIN_MAP: Record<string, string> = {
          Plastic: 'Blue Bin', Paper: 'Blue Bin', Cardboard: 'Blue Bin', Metal: 'Blue Bin',
          Glass: 'Green Bin', Organic: 'Brown Bin', Trash: 'Black Bin',
        };
        const rows = composition.map(c => [
          c.label,
          c.value,
          totalScans > 0 ? ((c.value / totalScans) * 100).toFixed(1) + '%' : '0%',
          BIN_MAP[c.label] || 'Black Bin',
        ]);
        const toCSVRow = (row: any[]) =>
          row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',');
        csvContent = [
          `"SwachhScan — Export — ${now}"`,
          `"Total Scans","${totalScans}"`,
          `"Kg Diverted","${kgDiverted.toFixed(2)}"`,
          '',
          toCSVRow(headers),
          ...rows.map(toCSVRow),
        ].join('\n');
      }

      // Trigger browser download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      link.download = `SwachhScan_Report_${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

    } catch (err) {
      // Fallback: export whatever stats we have in memory
      const dateStr = new Date().toISOString().slice(0, 10);
      const fallback = [
        `"SwachhScan Export — ${new Date().toLocaleString()}"`,
        `"Scans Today","${scansToday}"`,
        `"Kg Diverted","${kgDiverted}"`,
        `"Top Waste","${topWaste}"`,
      ].join('\n');
      const blob = new Blob([fallback], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `SwachhScan_Report_${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  // Simple donut chart using SVG
  const donutR = 60;
  const donutCirc = 2 * Math.PI * donutR;
  let donutOffset = 0;

  return (
    <div className="px-4 pb-24 pt-2 space-y-5 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-display font-bold">{t('analyticsDashboard')}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {backendOnline ? t('liveData') : t('backendOffline')}
          </p>
        </div>
          <motion.button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground font-medium hover:border-primary hover:text-primary transition-colors"
            whileTap={{ scale: 0.95 }}
          >
            <Download className="w-3.5 h-3.5" /> {t('exportBtn')}
          </motion.button>
      </div>

      {!backendOnline && !loading && (
        <div className="waste-card border-amber-500/30 bg-amber-500/5 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-400">Backend Not Running</p>
            <p className="text-xs text-muted-foreground mt-1">
              Start your Python server with: <code className="bg-muted px-1 rounded">uvicorn main:app --reload</code> in the <code className="bg-muted px-1 rounded">backend/</code> folder.
            </p>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.div
              key={s.label}
              className="waste-card flex items-center gap-3 p-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                <Icon className={`w-5 h-5 ${s.color}`} />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold font-display leading-tight truncate">{s.value}</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">{s.label}</div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Waste Composition Donut */}
      <motion.div
        className="waste-card p-4 space-y-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Waste Composition {totalScans > 0 ? `(${totalScans} ${t('scansToday')})` : `(${t('noScansYet')})`}
        </h3>

        {totalScans === 0 ? (
          <div className="flex flex-col items-center py-8 gap-3">
            <div className="w-20 h-20 rounded-full border-4 border-dashed border-border flex items-center justify-center">
              <BarChart3 className="w-8 h-8 text-muted-foreground/30" />
            </div>
            <p className="text-sm text-muted-foreground text-center">
              No scans recorded yet.<br />Upload an image to start tracking!
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-6">
            <svg width={160} height={160} className="-rotate-90 flex-shrink-0">
              {composition.map((c, idx) => {
                const segLen = totalScans > 0 ? (c.value / totalScans) * donutCirc : 0;
                const off = donutOffset;
                donutOffset += segLen;
                return (
                  <circle
                    key={c.label}
                    cx={80} cy={80} r={donutR}
                    fill="none"
                    stroke={COLORS[idx % COLORS.length]}
                    strokeWidth={20}
                    strokeDasharray={`${segLen} ${donutCirc - segLen}`}
                    strokeDashoffset={-off}
                  />
                );
              })}
              <circle cx={80} cy={80} r={50} fill="hsl(var(--card))" />
            </svg>
            <div className="space-y-2 flex-1">
              {composition.filter(c => c.value > 0).map((c, idx) => (
                <div key={c.label} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-sm flex-shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                  <span className="text-xs font-medium flex-1">{c.label}</span>
                  <span className="text-xs font-mono text-muted-foreground">{c.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* Hazardous Reports */}
      <motion.div
        className="waste-card p-4 space-y-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-destructive" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t('hazardousHotspots')}</h3>
        </div>
        <div className="space-y-2">
          {hazardousReports.map(r => (
            <div key={r.ward} className="flex items-center justify-between py-2.5 border-b border-border last:border-0">
              <div>
                <span className="text-sm font-medium">{r.ward}</span>
                <p className="text-xs text-muted-foreground">{t(r.type)}</p>
              </div>
              <div className="text-right">
                <span className="text-sm font-mono text-destructive font-bold">{r.count} {t('reportsLabel')}</span>
                <p className="text-[10px] text-muted-foreground">{r.last}{t('hoursAgo')}</p>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* City Performance */}
      <motion.div
        className="waste-card p-4 space-y-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t('topRecyclingWards')}</h3>
        {[
          { ward: 'Koramangala', rate: 78 },
          { ward: 'Indiranagar', rate: 72 },
          { ward: 'HSR Layout', rate: 68 },
          { ward: 'Whitefield', rate: 61 },
          { ward: 'Jayanagar', rate: 57 },
        ].map((w, i) => (
          <div key={w.ward} className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-24 truncate">{w.ward}</span>
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-primary rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${w.rate}%` }}
                transition={{ duration: 0.8, delay: 0.5 + i * 0.08 }}
              />
            </div>
            <span className="text-xs font-mono text-muted-foreground w-8 text-right">{w.rate}%</span>
          </div>
        ))}
      </motion.div>
      {/* Bin Color Guide */}
      <motion.div
        className="waste-card p-4 space-y-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
      >
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t('binColorGuide')}</h3>
        <div className="grid grid-cols-1 gap-2">
          {[
            { emoji: '🔵', color: '#3b82f6', nameKey: 'blueBinName', descKey: 'blueBinDesc', matchLabels: ['Plastic','Paper','Cardboard','Metal'] },
            { emoji: '🟢', color: '#10b981', nameKey: 'greenBinName', descKey: 'greenBinDesc', matchLabels: ['Glass'] },
            { emoji: '🟫', color: '#92400e', nameKey: 'brownBinName', descKey: 'brownBinDesc', matchLabels: [] },
            { emoji: '⚫', color: '#4b5563', nameKey: 'blackBinName', descKey: 'blackBinDesc', matchLabels: ['Trash'] },
            { emoji: '🔴', color: '#ef4444', nameKey: 'redDropoffName', descKey: 'redDropoffDesc', matchLabels: [] },
          ].map((bin) => {
            const count = bin.matchLabels.length > 0
              ? bin.matchLabels.reduce((s, lbl) => s + (composition.find(c => c.label === lbl)?.value ?? 0), 0)
              : 0;
            return (
              <div key={bin.nameKey} className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: `${bin.color}12` }}>
                <div className="w-10 h-12 rounded-xl flex items-center justify-center text-xl flex-shrink-0 shadow" style={{ background: `linear-gradient(135deg, ${bin.color}cc, ${bin.color}77)` }}>
                  {bin.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: bin.color }}>{t(bin.nameKey)}</p>
                  <p className="text-xs text-muted-foreground truncate">{t(bin.descKey)}</p>
                </div>
                {count > 0 && (
                  <div className="text-right flex-shrink-0">
                    <span className="text-sm font-bold font-mono" style={{ color: bin.color }}>{count}</span>
                    <p className="text-[9px] text-muted-foreground">{t('scansLabel')}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </motion.div>

    </div>
  );
}
