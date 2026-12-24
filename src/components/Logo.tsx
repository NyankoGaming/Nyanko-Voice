import { cn } from '../lib/format';

export function NyankoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="nyanko-grad" x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#a78bfa" />
          <stop offset="0.5" stopColor="#c084fc" />
          <stop offset="1" stopColor="#f472b6" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="19" fill="url(#nyanko-grad)" />
      <path d="M15.5 30 L12.5 12.5 L28.5 21.5 Z" fill="#ffffff" />
      <path d="M48.5 30 L51.5 12.5 L35.5 21.5 Z" fill="#ffffff" />
      <path d="M17.5 24.5 L16.2 16.8 L23 20.6 Z" fill="#f9a8d4" />
      <path d="M46.5 24.5 L47.8 16.8 L41 20.6 Z" fill="#f9a8d4" />
      <path
        d="M32 19.5 C20.5 19.5 14 27 14 36.5 C14 45.8 22 51.5 32 51.5 C42 51.5 50 45.8 50 36.5 C50 27 43.5 19.5 32 19.5 Z"
        fill="#ffffff"
      />
      <path
        d="M22.5 36.5 Q26 32.5 29.5 36.5"
        fill="none"
        stroke="#4c1d95"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M34.5 36.5 Q38 32.5 41.5 36.5"
        fill="none"
        stroke="#4c1d95"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M30.6 41.2 Q32 40.2 33.4 41.2 Q32.6 42.6 32 42.6 Q31.4 42.6 30.6 41.2 Z" fill="#f472b6" />
      <path
        d="M29 44.4 Q32 47.2 35 44.4"
        fill="none"
        stroke="#4c1d95"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M10 37.5 H16.5 M10.5 42.5 L16.5 41 M54 37.5 H47.5 M53.5 42.5 L47.5 41"
        stroke="#ffffff"
        strokeOpacity="0.85"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <NyankoMark className="size-10 shrink-0 drop-shadow-[0_6px_16px_rgba(168,85,247,0.45)]" />
      {compact ? null : (
        <div className="leading-tight">
          <div className="font-display text-[17px] font-semibold tracking-tight text-white">
            Nyanko <span className="text-gradient">Voice</span>
          </div>
          <div className="text-[11px] font-medium tracking-wide text-zinc-500">RVC VOICE CHANGER</div>
        </div>
      )}
    </div>
  );
}

export function Equalizer({
  active = true,
  className,
  bars = 4,
}: {
  active?: boolean;
  className?: string;
  bars?: number;
}) {
  const heights = [55, 100, 70, 90, 50, 80];
  return (
    <span className={cn('inline-flex h-3.5 items-end gap-[2.5px]', className)} aria-hidden="true">
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          className={cn('w-[3px] rounded-full bg-current', active ? 'eq-bar' : 'opacity-50')}
          style={{
            height: `${heights[i % heights.length]}%`,
            animationDelay: `${(i * 0.13) % 0.6}s`,
          }}
        />
      ))}
    </span>
  );
}
