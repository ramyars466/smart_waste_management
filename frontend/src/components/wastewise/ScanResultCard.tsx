import { motion } from 'framer-motion';
import { MapPin, Trash2 } from 'lucide-react';
import WasteBadge from './WasteBadge';
import ConfidenceMeter from './ConfidenceMeter';

interface ScanResultCardProps {
  label: string;
  type: 'recyclable' | 'hazardous' | 'general' | 'ewaste' | 'organic';
  confidence: number;
  instruction: string;
  binColor: string;
  allClasses?: { name: string; value: number }[];
}

// Map class → which bin with color + reason
const BIN_GUIDE: Record<string, { emoji: string; name: string; color: string; bg: string; reason: string }> = {
  Plastic:   { emoji: '🔵', name: 'Blue Bin (Plastic)',    color: '#3b82f6', bg: 'bg-blue-500/10',    reason: 'Rinse, crush & remove cap. Check triangle #1 or #2.' },
  Paper:     { emoji: '🔵', name: 'Blue Bin (Paper)',      color: '#3b82f6', bg: 'bg-blue-500/10',    reason: 'Keep dry & grease-free. Flatten large sheets.' },
  Cardboard: { emoji: '🔵', name: 'Blue Bin (Cardboard)',  color: '#3b82f6', bg: 'bg-blue-500/10',    reason: 'Flatten completely. Remove any plastic tape first.' },
  Glass:     { emoji: '🟢', name: 'Green Bin (Glass)',     color: '#10b981', bg: 'bg-emerald-500/10', reason: 'Rinse thoroughly. Remove metal lids separately.' },
  Metal:     { emoji: '🔵', name: 'Blue Bin (Metal)',      color: '#3b82f6', bg: 'bg-blue-500/10',    reason: 'Rinse & crush cans. Steel and aluminium are infinitely recyclable.' },
  Trash:     { emoji: '⚫', name: 'Black Bin (General)',   color: '#4b5563', bg: 'bg-gray-600/10',    reason: 'General non-recyclable waste. Do NOT mix with recyclables.' },
  Organic:   { emoji: '🟤', name: 'Brown Bin (Organic)',   color: '#92400e', bg: 'bg-amber-800/10',   reason: 'Food waste & plant matter. Goes to compost. Never burn.' },
  Hazardous: { emoji: '🔴', name: 'Red Bin (Hazardous)',   color: '#ef4444', bg: 'bg-red-500/10',     reason: 'Batteries, chemicals — take to a certified hazardous waste drop-off.' },
};

// Fallback mapping based on general category if specific item isn't in BIN_GUIDE
const CATEGORY_GUIDE: Record<string, { emoji: string; name: string; color: string; bg: string; reason: string }> = {
  recyclable: { emoji: '🔵', name: 'Blue Bin (Recyclable)', color: '#3b82f6', bg: 'bg-blue-500/10', reason: 'Place in the recycling bin. Ensure it is clean.' },
  general:    { emoji: '⚫', name: 'Black Bin (General)',   color: '#4b5563', bg: 'bg-gray-600/10', reason: 'General non-recyclable waste. Do NOT mix with recyclables.' },
  organic:    { emoji: '🟤', name: 'Brown Bin (Organic)',   color: '#92400e', bg: 'bg-amber-800/10', reason: 'Food waste & plant matter. Goes to compost.' },
  hazardous:  { emoji: '🔴', name: 'Red Bin (Hazardous)',   color: '#ef4444', bg: 'bg-red-500/10',  reason: 'Batteries, electronics, chemicals — take to a certified drop-off.' },
  ewaste:     { emoji: '🟠', name: 'Orange Bin (E-Waste)',  color: '#f97316', bg: 'bg-orange-500/10', reason: 'Electronic waste. Take to a specialized e-waste recycling center.' }
};

const DEFAULT_BIN = { emoji: '⚫', name: 'General Waste Bin', color: '#4b5563', bg: 'bg-gray-600/10', reason: 'When in doubt, use the general waste bin.' };

export default function ScanResultCard({ label, type, confidence, instruction, binColor, allClasses }: ScanResultCardProps) {
  const normalizedLabel = label.charAt(0).toUpperCase() + label.slice(1).toLowerCase();
  
  // 1. Try exact label match
  // 2. Try lowercase category match
  // 3. Fallback to default
  const bin = BIN_GUIDE[normalizedLabel] || BIN_GUIDE[label] || CATEGORY_GUIDE[type] || DEFAULT_BIN;

  return (
    <motion.div
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 80, opacity: 0 }}
      transition={{ type: 'spring', damping: 25 }}
      className="w-full max-w-sm space-y-4"
    >
      {/* Detection result */}
      <div className="waste-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-display font-bold">{label.toUpperCase()}</h2>
            <WasteBadge type={type} className="mt-1" />
          </div>
          <ConfidenceMeter value={confidence} size={80} />
        </div>

        {/* Disposal instruction from AI */}
        <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/50">
          <Trash2 className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
          <p className="text-sm text-foreground leading-relaxed">{instruction}</p>
        </div>
      </div>

      {/* BIG BIN COLOR CARD */}
      <motion.div
        className="waste-card border-l-4 space-y-3"
        style={{ borderColor: bin.color }}
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.2 }}
      >
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Trash2 className="w-3.5 h-3.5" /> Which Bin?
        </h3>
        <div className="flex items-center gap-4">
          {/* Big bin emoji */}
          <div
            className="w-16 h-20 rounded-2xl flex flex-col items-center justify-center text-white flex-shrink-0 shadow-lg"
            style={{ background: `linear-gradient(135deg, ${bin.color}cc, ${bin.color}88)`, boxShadow: `0 4px 20px ${bin.color}50` }}
          >
            <span className="text-3xl">{bin.emoji}</span>
          </div>
          <div className="flex-1">
            <p className="font-bold text-base leading-snug">{bin.name}</p>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{bin.reason}</p>
          </div>
        </div>
      </motion.div>

      {/* All classes bar chart */}
      {allClasses && allClasses.length > 0 && (
        <div className="waste-card space-y-2">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">AI Confidence — All Classes</h4>
          {allClasses.map(c => (
            <div key={c.name} className="flex items-center gap-2">
              <span className="text-xs w-16 text-muted-foreground truncate">{c.name}</span>
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-primary rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${c.value}%` }}
                  transition={{ duration: 0.8, delay: 0.2 }}
                />
              </div>
              <span className="text-[10px] font-mono text-muted-foreground w-10 text-right">{c.value.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      )}

      {/* Navigate to nearest bin */}
      <motion.button
        onClick={() => window.dispatchEvent(new CustomEvent('app-navigate', { detail: { tab: 'map' } }))}
        className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-primary text-primary-foreground font-display font-semibold"
        whileTap={{ scale: 0.97 }}
        whileHover={{ scale: 1.02 }}
      >
        <MapPin className="w-4 h-4" /> Find Nearest {bin.name.split('(')[0].trim()}
      </motion.button>
    </motion.div>
  );
}
