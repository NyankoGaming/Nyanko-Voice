import { Gauge, RotateCcw, TriangleAlert } from 'lucide-react';
import { useApp } from '../store';
import type { ModelSettings } from '../types';
import {
  backendLabel,
  clamp,
  cn,
  formatPitch,
  latencyEstimateMs,
  sampleRateLabel,
} from '../lib/format';
import { Badge, ChipGroup, IconButton, Select, Slider, Spinner } from './ui';
import { VoiceAvatar } from './VoiceAvatar';
import { NyankoMark } from './Logo';

const CHUNK_OPTIONS_MS = [40, 80, 120, 160, 200, 300];
const CONTEXT_OPTIONS_S = [0.2, 0.4, 0.6, 0.8, 1.0];

function SettingLabel({
  label,
  value,
  hint,
  disabled,
}: {
  label: string;
  value: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div className="mb-1">
      <div className="flex items-center justify-between gap-2">
        <span className={cn('text-[13px] font-medium', disabled ? 'text-zinc-500' : 'text-zinc-200')}>{label}</span>
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums',
            disabled ? 'bg-white/5 text-zinc-500' : 'bg-violet-500/15 text-violet-200',
          )}
        >
          {value}
        </span>
      </div>
      {hint ? <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{hint}</p> : null}
    </div>
  );
}

export function Inspector() {
  const models = useApp((s) => s.models);
  const selected = useApp((s) => s.selected);
  const settings = useApp((s) => s.settings);
  const info = useApp((s) => s.info);
  const status = useApp((s) => s.status);
  const patchModelSettings = useApp((s) => s.patchModelSettings);

  const model = models.find((m) => m.id === selected) ?? null;

  if (!model) {
    return (
      <aside className="panel flex flex-col items-center justify-center rounded-3xl p-8 text-center lg:sticky lg:top-0">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-white/8 bg-white/[0.03]">
          <NyankoMark className="size-9 opacity-40 grayscale" />
        </div>
        <div className="mt-4 font-display text-base font-semibold text-zinc-200">No voice selected</div>
        <p className="mt-1.5 max-w-[220px] text-xs leading-relaxed text-zinc-500">
          Pick a voice card to tune its pitch, index, and latency — or add a new voice to your library.
        </p>
      </aside>
    );
  }

  const current: ModelSettings = settings?.model_id === model.id && settings.model ? settings.model : model.settings;
  const defaults = info?.defaults?.model;
  const running = status?.state === 'running';
  const loading = status?.state === 'loading';
  const engine = status?.engine;
  const perf = status?.perf;
  const chunkMs = (engine?.chunk_sec ?? current.chunk_sec) * 1000;
  const p50 = perf?.proc_ms_p50 ?? 0;
  const p99 = perf?.proc_ms_p99 ?? 0;
  const budgetPct = clamp((p99 / Math.max(chunkMs, 1)) * 100, 0, 100);
  const perfTight = running && (p99 > chunkMs || (perf?.deadline_misses ?? 0) > 0);
  const latency = latencyEstimateMs(status);
  const backend = engine?.backend ?? settings?.global.backend ?? info?.recommended_backend ?? 'cpu';

  const chunkOptions = CHUNK_OPTIONS_MS.includes(Math.round(current.chunk_sec * 1000))
    ? CHUNK_OPTIONS_MS
    : [...CHUNK_OPTIONS_MS, Math.round(current.chunk_sec * 1000)].sort((a, b) => a - b);
  const contextOptions = CONTEXT_OPTIONS_S.includes(current.context_sec)
    ? CONTEXT_OPTIONS_S
    : [...CONTEXT_OPTIONS_S, current.context_sec].sort((a, b) => a - b);

  const isDefault =
    !!defaults &&
    Math.abs(defaults.pitch_shift - current.pitch_shift) < 1e-6 &&
    Math.abs(defaults.index_ratio - current.index_ratio) < 1e-6 &&
    Math.abs(defaults.chunk_sec - current.chunk_sec) < 1e-6 &&
    Math.abs(defaults.context_sec - current.context_sec) < 1e-6 &&
    Math.abs(defaults.protect - current.protect) < 1e-6 &&
    defaults.speaker_id === current.speaker_id;

  const indexDisabled = !model.has_index;
  const protectDisabled = !(model.has_index && model.has_f0);

  return (
    <aside className="panel flex flex-col rounded-3xl p-5 lg:sticky lg:top-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <VoiceAvatar model={model} className="size-12 rounded-xl text-xl ring-1 ring-white/10" />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
              Voice settings
            </div>
            <div className="truncate font-display text-base font-semibold text-white">{model.name}</div>
          </div>
        </div>
        <IconButton
          label="Reset settings to defaults"
          disabled={isDefault || !defaults}
          onClick={() => {
            if (!defaults) return;
            void patchModelSettings({
              pitch_shift: defaults.pitch_shift,
              index_ratio: defaults.index_ratio,
              chunk_sec: defaults.chunk_sec,
              context_sec: defaults.context_sec,
              speaker_id: defaults.speaker_id,
              protect: defaults.protect,
            });
          }}
        >
          <RotateCcw className="size-4" />
        </IconButton>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge tone="violet">RVC v2</Badge>
        <Badge>{sampleRateLabel(model.sample_rate)}</Badge>
        <Badge tone={model.has_f0 ? 'cyan' : 'neutral'}>{model.has_f0 ? 'F0 pitch' : 'No F0'}</Badge>
        {model.has_index ? <Badge tone="emerald">Index ready</Badge> : <Badge>No index</Badge>}
      </div>

      {loading ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <Spinner className="size-3.5" />
          Rebuilding the engine for this voice…
        </div>
      ) : null}

      <div className="mt-4 space-y-4 border-t border-white/6 pt-4">
        <div>
          <SettingLabel
            label="Pitch shift"
            value={formatPitch(current.pitch_shift)}
            hint="Raise for a higher voice, lower for a deeper voice. 12 semitones = one octave."
          />
          <Slider
            ariaLabel="Pitch shift"
            min={-24}
            max={24}
            step={1}
            value={current.pitch_shift}
            onCommit={(v) => void patchModelSettings({ pitch_shift: v })}
          />
        </div>

        <div>
          <SettingLabel
            label="Index ratio"
            value={indexDisabled ? 'No index' : current.index_ratio.toFixed(2)}
            hint={
              indexDisabled
                ? 'Add an .index file to this voice (card menu → Add index file) to unlock this.'
                : 'How strongly the voice leans toward the model’s training data. 0 = off, higher = closer match.'
            }
            disabled={indexDisabled}
          />
          <Slider
            ariaLabel="Index ratio"
            min={0}
            max={1}
            step={0.01}
            disabled={indexDisabled}
            value={current.index_ratio}
            onCommit={(v) => void patchModelSettings({ index_ratio: Number(v.toFixed(2)) })}
          />
        </div>

        <div>
          <SettingLabel
            label="Protect"
            value={protectDisabled ? 'Unavailable' : current.protect.toFixed(2)}
            hint={
              protectDisabled
                ? 'Works only with an index file and an F0 voice model.'
                : 'Protects breathy and unvoiced sounds from the index. 0.50 = off.'
            }
            disabled={protectDisabled}
          />
          <Slider
            ariaLabel="Protect"
            min={0}
            max={0.5}
            step={0.01}
            disabled={protectDisabled}
            value={protectDisabled ? 0.5 : current.protect}
            onCommit={(v) => void patchModelSettings({ protect: Number(v.toFixed(2)) })}
          />
        </div>

        <div className="border-t border-white/6 pt-4">
          <SettingLabel
            label="Chunk size"
            value={`${Math.round(current.chunk_sec * 1000)} ms`}
            hint="Lower = less delay but heavier load. 80 ms is the sweet spot for most PCs."
          />
          <ChipGroup
            value={Math.round(current.chunk_sec * 1000)}
            options={chunkOptions.map((ms) => ({ value: ms, label: `${ms} ms` }))}
            disabled={loading}
            onChange={(ms) => void patchModelSettings({ chunk_sec: ms / 1000 })}
          />
        </div>

        <div>
          <SettingLabel
            label="Context length"
            value={`${current.context_sec.toFixed(1)} s`}
            hint="How much previous audio the engine looks at. More context = steadier voice, slightly slower."
          />
          <ChipGroup
            value={current.context_sec}
            options={contextOptions.map((sec) => ({ value: sec, label: `${sec.toFixed(1)} s` }))}
            disabled={loading}
            onChange={(sec) => void patchModelSettings({ context_sec: sec })}
          />
        </div>

        {model.n_speakers > 1 ? (
          <div>
            <SettingLabel label="Speaker" value={`#${current.speaker_id + 1}`} hint="This model contains multiple speakers." />
            <Select
              ariaLabel="Speaker"
              value={String(current.speaker_id)}
              onChange={(v) => void patchModelSettings({ speaker_id: Number(v) })}
            >
              {Array.from({ length: model.n_speakers }).map((_, i) => (
                <option key={i} value={String(i)}>
                  Speaker {i + 1}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
      </div>

      <div className="mt-5 border-t border-white/6 pt-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
            <Gauge className="size-3.5 text-violet-300" />
            Performance
          </div>
          <span className="text-[11px] text-zinc-500">{backendLabel(backend)}</span>
        </div>

        {running && perf ? (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-white/6 bg-white/[0.03] px-2.5 py-2">
                <div className="text-[10px] font-medium text-zinc-500">Process p50</div>
                <div className="mt-0.5 text-sm font-semibold text-zinc-100 tabular-nums">{p50.toFixed(1)} ms</div>
              </div>
              <div className="rounded-xl border border-white/6 bg-white/[0.03] px-2.5 py-2">
                <div className="text-[10px] font-medium text-zinc-500">p99</div>
                <div className={cn('mt-0.5 text-sm font-semibold tabular-nums', perfTight ? 'text-amber-300' : 'text-zinc-100')}>
                  {p99.toFixed(1)} ms
                </div>
              </div>
              <div className="rounded-xl border border-white/6 bg-white/[0.03] px-2.5 py-2">
                <div className="text-[10px] font-medium text-zinc-500">Delay</div>
                <div className="mt-0.5 text-sm font-semibold text-zinc-100 tabular-nums">
                  {latency !== null ? `${Math.round(latency)} ms` : '—'}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="text-zinc-500">99th percentile vs. {chunkMs.toFixed(0)} ms chunk budget</span>
                <span className={cn('font-semibold tabular-nums', perfTight ? 'text-amber-300' : 'text-emerald-300')}>
                  {Math.round((p99 / Math.max(chunkMs, 1)) * 100)}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  className={cn(
                    'h-full rounded-full transition-[width] duration-300',
                    perfTight
                      ? 'bg-gradient-to-r from-amber-400 to-rose-400'
                      : 'bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400',
                  )}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-500">
              <span>Dropped audio: {Math.round(perf.input_dropped_ms)} ms</span>
              <span>Deadline misses: {perf.deadline_misses}</span>
            </div>

            {perfTight ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                Processing is slower than the chunk budget. Try a larger chunk size, or switch to the DirectML backend in Settings.
              </div>
            ) : null}
          </div>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-zinc-500">
            {loading
              ? 'The engine is building this voice — live stats will appear in a moment.'
              : 'Start voice changing to see live processing time, delay, and dropped audio here.'}
          </p>
        )}
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-zinc-600">
        Settings are saved automatically for each voice.
      </p>
    </aside>
  );
}
