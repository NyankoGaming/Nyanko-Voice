import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { useApp } from '../store';
import { cn } from '../lib/format';

const TONE = {
  success: {
    icon: CheckCircle2,
    ring: 'border-emerald-400/30',
    iconColor: 'text-emerald-300',
    bar: 'bg-emerald-400',
  },
  error: {
    icon: TriangleAlert,
    ring: 'border-rose-400/35',
    iconColor: 'text-rose-300',
    bar: 'bg-rose-400',
  },
  info: {
    icon: Info,
    ring: 'border-violet-400/30',
    iconColor: 'text-violet-300',
    bar: 'bg-violet-400',
  },
} as const;

export function Toasts() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed right-5 bottom-5 z-[70] flex w-[380px] max-w-[calc(100vw-40px)] flex-col gap-2.5">
      {toasts.map((t) => {
        const tone = TONE[t.kind];
        const Icon = tone.icon;
        return (
          <div
            key={t.id}
            role="status"
            className={cn(
              'panel-solid pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl py-3 pr-2.5 pl-3.5 animate-pop',
              tone.ring,
            )}
          >
            <span className={cn('absolute top-0 bottom-0 left-0 w-[3px]', tone.bar)} />
            <Icon className={cn('mt-0.5 size-[18px] shrink-0', tone.iconColor)} />
            <div className="min-w-0 flex-1 pt-0.5 text-[13px] leading-relaxed break-words text-zinc-100">
              {t.message}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismiss(t.id)}
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white/8 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
