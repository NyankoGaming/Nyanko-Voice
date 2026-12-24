import { useEffect, useState } from 'react';
import { getIconDataUrl } from '../lib/api';
import { cn, gradientFor } from '../lib/format';
import type { Model } from '../types';

export function VoiceAvatar({
  model,
  className,
  textClassName,
}: {
  model: Model;
  className?: string;
  textClassName?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!model.has_icon) {
      setSrc(null);
      return;
    }
    getIconDataUrl(model)
      .then((url) => {
        if (alive) setSrc(url);
      })
      .catch(() => {
        if (alive) setSrc(null);
      });
    return () => {
      alive = false;
    };
  }, [model.id, model.has_icon, model.icon_rev]);

  if (src) {
    return (
      <img
        src={src}
        alt=""
        draggable={false}
        className={cn('shrink-0 object-cover', className)}
      />
    );
  }

  const gradient = gradientFor(model.id || model.name || 'voice');
  const letter = (model.name || '?').trim().charAt(0).toUpperCase() || '?';

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br',
        gradient,
        className,
      )}
    >
      <div className="absolute -right-3 -bottom-4 size-16 rounded-full bg-white/20 blur-md" />
      <div className="absolute -top-5 -left-4 size-14 rounded-full bg-black/15 blur-md" />
      <span
        className={cn(
          'relative font-display font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]',
          textClassName ?? 'text-2xl',
        )}
      >
        {letter}
      </span>
      <svg
        className="absolute right-2 bottom-2 h-3.5 w-6 text-white/50"
        viewBox="0 0 26 14"
        fill="currentColor"
        aria-hidden="true"
      >
        <rect x="1" y="5" width="2.5" height="4" rx="1.25" />
        <rect x="6" y="2" width="2.5" height="10" rx="1.25" />
        <rect x="11" y="0.5" width="2.5" height="13" rx="1.25" />
        <rect x="16" y="3" width="2.5" height="8" rx="1.25" />
        <rect x="21" y="5.5" width="2.5" height="3" rx="1.25" />
      </svg>
    </div>
  );
}
