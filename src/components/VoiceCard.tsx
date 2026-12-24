import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Database,
  Image as ImageIcon,
  MoreVertical,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { Model } from '../types';
import {
  cn,
  embedderLabel,
  formatBytes,
  sampleRateLabel,
} from '../lib/format';
import { Badge } from './ui';
import { Equalizer } from './Logo';
import { VoiceAvatar } from './VoiceAvatar';

export interface VoiceCardProps {
  model: Model;
  selected: boolean;
  running: boolean;
  onSelect: () => void;
  onRename: () => void;
  onChangeIcon: () => void;
  onReplaceIndex: () => void;
  onRemoveIndex: () => void;
  onDelete: () => void;
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors',
        danger
          ? 'text-rose-300 hover:bg-rose-500/12 hover:text-rose-200'
          : 'text-zinc-300 hover:bg-white/8 hover:text-white',
      )}
    >
      <span className="shrink-0 opacity-80">{icon}</span>
      {label}
    </button>
  );
}

export function VoiceCard({
  model,
  selected,
  running,
  onSelect,
  onRename,
  onChangeIcon,
  onReplaceIndex,
  onRemoveIndex,
  onDelete,
}: VoiceCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const specialVocoder = model.vocoder && model.vocoder !== 'HiFi-GAN' ? model.vocoder : null;
  const specialEmbedder = embedderLabel(model.embedder);
  const vectorLabel =
    model.index_vectors >= 1_000_000
      ? `${(model.index_vectors / 1_000_000).toFixed(1)}M`
      : model.index_vectors >= 1000
        ? `${Math.round(model.index_vectors / 1000)}k`
        : String(model.index_vectors || 0);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        'panel group relative flex min-h-[214px] cursor-pointer flex-col rounded-2xl p-4 text-left transition-all duration-200',
        'hover:-translate-y-0.5 hover:border-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60',
        selected &&
          'border-violet-400/60 bg-gradient-to-b from-violet-500/15 via-ink-850/60 to-transparent shadow-[0_0_0_1px_rgba(167,139,250,0.25),0_20px_55px_-26px_rgba(139,92,246,0.7)] hover:border-violet-300/70',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <VoiceAvatar
          model={model}
          className={cn(
            'size-14 rounded-2xl text-2xl ring-1 ring-white/10 transition-transform duration-200 group-hover:scale-[1.03]',
            selected && 'ring-2 ring-violet-300/60',
          )}
        />
        <div className="flex items-center gap-1.5">
          {running ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold tracking-wider text-emerald-300">
              <Equalizer className="text-emerald-300" bars={3} />
              LIVE
            </span>
          ) : selected ? (
            <span
              className="inline-flex size-6 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-[0_4px_14px_-4px_rgba(168,85,247,0.9)]"
              title="Selected voice"
            >
              <Check className="size-3.5" strokeWidth={3} />
            </span>
          ) : null}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-label={`More options for ${model.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((v) => !v);
              }}
              className={cn(
                'inline-flex size-7 items-center justify-center rounded-lg text-zinc-500 transition-all',
                'hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60',
                menuOpen
                  ? 'bg-white/10 text-white opacity-100'
                  : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
              )}
            >
              <MoreVertical className="size-4" />
            </button>
            {menuOpen ? (
              <div
                className="panel-solid absolute top-9 right-0 z-30 w-48 rounded-xl p-1.5 animate-pop"
                onClick={(e) => e.stopPropagation()}
              >
                <MenuItem
                  icon={<Pencil className="size-4" />}
                  label="Rename / edit"
                  onClick={() => {
                    setMenuOpen(false);
                    onRename();
                  }}
                />
                <MenuItem
                  icon={<ImageIcon className="size-4" />}
                  label="Change cover image"
                  onClick={() => {
                    setMenuOpen(false);
                    onChangeIcon();
                  }}
                />
                <MenuItem
                  icon={<Database className="size-4" />}
                  label={model.has_index ? 'Replace index file' : 'Add index file'}
                  onClick={() => {
                    setMenuOpen(false);
                    onReplaceIndex();
                  }}
                />
                {model.has_index ? (
                  <MenuItem
                    icon={<X className="size-4" />}
                    label="Remove index file"
                    onClick={() => {
                      setMenuOpen(false);
                      onRemoveIndex();
                    }}
                  />
                ) : null}
                <div className="my-1 h-px bg-white/8" />
                <MenuItem
                  danger
                  icon={<Trash2 className="size-4" />}
                  label="Delete voice"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-3.5 min-w-0">
        <div className="truncate font-display text-[17px] leading-snug font-semibold text-white">
          {model.name}
        </div>
        <div className="mt-0.5 truncate text-xs text-zinc-500">
          {model.description?.trim() || 'RVC v2 voice model'}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap gap-1.5 pt-3.5">
        <Badge>{sampleRateLabel(model.sample_rate)}</Badge>
        <Badge tone={model.has_f0 ? 'cyan' : 'neutral'}>{model.has_f0 ? 'F0' : 'No F0'}</Badge>
        {model.has_index ? <Badge tone="violet">Index</Badge> : null}
        {model.n_speakers > 1 ? <Badge tone="amber">{model.n_speakers} speakers</Badge> : null}
        {specialVocoder ? <Badge tone="emerald">{specialVocoder}</Badge> : null}
        {specialEmbedder ? <Badge tone="emerald">{specialEmbedder}</Badge> : null}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2.5 text-[11px] text-zinc-600">
        <span>{formatBytes(model.file_bytes)}</span>
        <span>{model.has_index ? `${vectorLabel} index vectors` : 'No index'}</span>
      </div>
    </div>
  );
}
