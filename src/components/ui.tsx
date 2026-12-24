import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import { cn } from '../lib/format';

/* ------------------------------------------------------------------ */
/* Spinner                                                             */
/* ------------------------------------------------------------------ */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('animate-spin', className ?? 'size-4')} aria-hidden />;
}

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'btn-gradient text-white font-semibold',
  secondary: 'bg-white/6 hover:bg-white/10 text-zinc-100 border border-white/10',
  ghost: 'text-zinc-300 hover:text-white hover:bg-white/6',
  danger: 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/30',
  outline: 'border border-white/12 hover:border-white/25 text-zinc-200 hover:bg-white/5',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center font-medium whitespace-nowrap transition-all duration-150 select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900',
        'disabled:opacity-45 disabled:pointer-events-none',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Spinner className="size-4" /> : null}
      {children}
    </button>
  );
}

export function IconButton({
  className,
  label,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-8 items-center justify-center rounded-lg text-zinc-400 transition-colors',
        'hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60',
        'disabled:opacity-40 disabled:pointer-events-none',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Badge                                                               */
/* ------------------------------------------------------------------ */

type BadgeTone = 'neutral' | 'violet' | 'emerald' | 'amber' | 'rose' | 'cyan';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-white/6 text-zinc-300 border-white/10',
  violet: 'bg-violet-500/15 text-violet-200 border-violet-400/25',
  emerald: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/25',
  amber: 'bg-amber-500/15 text-amber-200 border-amber-400/25',
  rose: 'bg-rose-500/15 text-rose-200 border-rose-400/25',
  cyan: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/25',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap',
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  children,
  className,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  dismissible?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && dismissible) onClose();
      }}
    >
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" />
      <div
        className={cn(
          'panel-solid relative z-10 max-h-[88vh] w-full overflow-hidden rounded-3xl animate-pop flex flex-col',
          className ?? 'max-w-lg',
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ModalClose({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label="Close"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex size-9 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/8 hover:text-white disabled:opacity-40"
    >
      <X className="size-5" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Toggle                                                              */
/* ------------------------------------------------------------------ */

export function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60',
        checked ? 'border-violet-400/50 bg-violet-500' : 'border-white/10 bg-white/8',
        disabled && 'opacity-40',
      )}
    >
      <span
        className={cn(
          'absolute top-1/2 size-4 -translate-y-1/2 rounded-full bg-white shadow transition-all duration-200',
          checked ? 'left-[22px]' : 'left-[3px]',
        )}
      />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Slider                                                              */
/* ------------------------------------------------------------------ */

export function Slider({
  value,
  min,
  max,
  step,
  disabled,
  onCommit,
  ariaLabel,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onCommit: (value: number) => void;
  ariaLabel: string;
}) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;
  const pct = Math.min(100, Math.max(0, ((shown - min) / (max - min)) * 100));
  const track = `linear-gradient(to right, #a78bfa 0%, #f472b6 ${pct}%, rgba(255,255,255,0.09) ${pct}%)`;

  const commit = () => {
    if (draft !== null) {
      if (draft !== value) onCommit(draft);
      setDraft(null);
    }
  };

  return (
    <input
      type="range"
      className="ny-range"
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={shown}
      disabled={disabled}
      style={{ '--track': track } as CSSProperties}
      onChange={(e) => setDraft(Number(e.target.value))}
      onPointerUp={commit}
      onPointerCancel={commit}
      onBlur={commit}
      onKeyUp={(e) => {
        if (e.key.startsWith('Arrow') || ['Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) commit();
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Segmented chips                                                     */
/* ------------------------------------------------------------------ */

export function ChipGroup<T extends string | number>({
  value,
  options,
  onChange,
  disabled,
  className,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap gap-1.5', disabled && 'opacity-45 pointer-events-none', className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              'h-8 min-w-[52px] rounded-lg border px-2.5 text-xs font-medium transition-all duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60',
              active
                ? 'border-violet-400/50 bg-violet-500/25 text-white shadow-[0_0_18px_-6px_rgba(139,92,246,0.7)]'
                : 'border-white/8 bg-white/4 text-zinc-400 hover:border-white/15 hover:bg-white/8 hover:text-zinc-100',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Settings row                                                        */
/* ------------------------------------------------------------------ */

export function SettingsRow({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-6 py-3.5', className)}>
      <div className="min-w-0">
        <div className="text-sm font-medium text-zinc-100">{label}</div>
        {hint ? <div className="mt-0.5 text-xs leading-relaxed text-zinc-500">{hint}</div> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Progress bar                                                        */
/* ------------------------------------------------------------------ */

export function ProgressBar({
  value,
  className,
  indeterminate,
}: {
  value: number;
  className?: string;
  indeterminate?: boolean;
}) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className={cn('relative h-2 w-full overflow-hidden rounded-full bg-white/8', className)}>
      <div
        className={cn(
          'relative h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-400 transition-[width] duration-300',
          indeterminate && 'w-1/3',
        )}
        style={indeterminate ? undefined : { width: `${pct}%` }}
      >
        <div className="shimmer-bar absolute inset-0 rounded-full" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Select                                                              */
/* ------------------------------------------------------------------ */

export function Select({
  value,
  onChange,
  children,
  className,
  disabled,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'native-select glass-input h-10 w-full rounded-xl px-3 text-sm text-zinc-100 disabled:opacity-45',
        className,
      )}
    >
      {children}
    </select>
  );
}
