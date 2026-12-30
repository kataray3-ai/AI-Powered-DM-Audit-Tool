interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

export function getScoreTone(score: number): {
  stroke: string;
  text: string;
  label: 'Excellent' | 'Good' | 'Needs Improvement' | 'Poor';
} {
  if (score >= 90) {
    return { stroke: '#4ADE80', text: 'text-emerald-400', label: 'Excellent' };
  }
  if (score >= 75) {
    return { stroke: '#FACC15', text: 'text-yellow-300', label: 'Good' };
  }
  if (score >= 50) {
    return { stroke: '#FBBF24', text: 'text-amber-400', label: 'Needs Improvement' };
  }
  return { stroke: '#F87171', text: 'text-red-400', label: 'Poor' };
}

export function ScoreRing({
  score,
  size = 112,
  strokeWidth = 9,
  label,
  sublabel,
}: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;
  const tone = getScoreTone(clamped);

  return (
    <div className="inline-flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#1E293B"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-mono font-semibold tabular-nums text-slate-50 leading-none"
            style={{ fontSize: Math.round(size * 0.28) }}
          >
            {clamped}
          </span>
          {size >= 90 && (
            <span className="text-[11px] text-slate-400 mt-1 tabular-nums">/ 100</span>
          )}
        </div>
      </div>
      {label && <span className="mt-2 text-xs font-semibold text-slate-100">{label}</span>}
      {sublabel && <span className="text-[11px] text-slate-400">{sublabel}</span>}
    </div>
  );
}
