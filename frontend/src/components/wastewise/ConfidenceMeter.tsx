interface ConfidenceMeterProps {
  value: number; // 0-100
  size?: number;
}

export default function ConfidenceMeter({ value, size = 120 }: ConfidenceMeterProps) {
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  const cx = size / 2;
  const cy = size / 2;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={cx} cy={cy} r={radius} stroke="hsl(var(--muted))" strokeWidth={stroke} fill="none" />
        <circle
          cx={cx} cy={cy} r={radius}
          stroke="hsl(var(--accent))"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 1s ease-out',
            filter: 'drop-shadow(0 0 6px hsl(var(--accent)))',
          }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-bold font-display text-foreground">{value}%</span>
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">confidence</span>
      </div>
    </div>
  );
}
