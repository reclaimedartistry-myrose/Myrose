'use client';

interface ModernRangeSliderProps {
  min: number;
  max: number;
  minValue: number;
  maxValue: number;
  onChange: (nextMin: number, nextMax: number) => void;
  label?: string;
  unitSuffix?: string;
}

export function ModernRangeSlider({
  min,
  max,
  minValue,
  maxValue,
  onChange,
  label = 'Age Range',
  unitSuffix = ' yrs',
}: ModernRangeSliderProps) {
  const span = Math.max(1, max - min);
  const leftPct = Math.max(0, Math.min(100, ((minValue - min) / span) * 100));
  const rightPct = Math.max(0, Math.min(100, ((maxValue - min) / span) * 100));

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold uppercase tracking-[0.08em] text-[#FDA4BA]">
          {label}
        </span>
        <span className="rounded-full border border-[#FF85A2]/35 bg-[#C81444]/30 px-2.5 py-0.5 font-semibold tabular-nums text-white">
          {minValue} – {maxValue}
          {unitSuffix}
        </span>
      </div>

      <div className="relative flex h-7 items-center">
        {/* Background Rail */}
        <div className="h-1.5 w-full rounded-full bg-white/15" />

        {/* Active Glowing Crimson Fill */}
        <div
          className="pointer-events-none absolute h-1.5 rounded-full bg-gradient-to-r from-[#F43F6E] via-[#E11D48] to-[#FDA4BA] shadow-[0_0_12px_rgba(244,63,110,0.65)]"
          style={{
            left: `${leftPct}%`,
            width: `${Math.max(0, rightPct - leftPct)}%`,
          }}
        />

        {/* Min Thumb */}
        <input
          type="range"
          min={min}
          max={max}
          value={minValue}
          aria-label={`Minimum ${label}`}
          onChange={(e) => {
            const val = Math.min(Number(e.target.value), maxValue - 1);
            onChange(val, maxValue);
          }}
          className="modern-dual-range pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent"
        />

        {/* Max Thumb */}
        <input
          type="range"
          min={min}
          max={max}
          value={maxValue}
          aria-label={`Maximum ${label}`}
          onChange={(e) => {
            const val = Math.max(Number(e.target.value), minValue + 1);
            onChange(minValue, val);
          }}
          className="modern-dual-range pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent"
        />
      </div>
    </div>
  );
}
