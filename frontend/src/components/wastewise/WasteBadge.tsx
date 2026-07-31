import { cn } from '@/lib/utils';

type WasteType = 'recyclable' | 'hazardous' | 'general' | 'ewaste' | 'organic';

const config: Record<WasteType, { label: string; className: string }> = {
  recyclable: { label: 'Recyclable', className: 'badge-recyclable' },
  hazardous: { label: 'Hazardous', className: 'badge-hazardous' },
  general: { label: 'General', className: 'badge-general' },
  ewaste: { label: 'E-Waste', className: 'badge-ewaste' },
  organic: { label: 'Organic', className: 'badge-organic' },
};

interface WasteBadgeProps {
  type: WasteType;
  className?: string;
}

export default function WasteBadge({ type, className }: WasteBadgeProps) {
  const c = config[type];
  return (
    <span className={cn('inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border', c.className, className)}>
      {c.label}
    </span>
  );
}
