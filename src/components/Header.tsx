import { Activity, Gauge, Mic, RotateCw, Square } from 'lucide-react';
import { useApp } from '../store';
import {
  backendLabel,
  cn,
  latencyEstimateMs,
  levelToPercent,
} from '../lib/format';
import { Spinner } from './ui';

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  voices: { title: 'Voices', subtitle: 'Pick a voice, tweak its sound, and start talking.' },
  audio: { title: 'Audio setup', subtitle: 'Route your microphone, virtual mic, and headphones.' },
  settings: { title: 'Settings', subtitle: 'Engine, storage, and app preferences.' },
};

function MiniMeter({ label, db }: { label: string; db: number }) {
  const pct = levelToPercent(db);
  return (
    <div className="flex items-center gap-1.5" title={`${label} level: ${db <= -119 ? 'silent' : `${db.toFixed(1)} dB`}`}>
      <span className="text-[10px] font-semibold text-zinc-500">{label}</span>
      <div className="h-1.5 w-10 overflow-hidden rounded-full bg-white/10">
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-100',
            pct > 88 ? 'bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-400' : 'bg-gradient-to-r from-emerald-400 to-teal-300',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function Header() {
  const page = useApp((s) => s.page);
  const engine = useApp((s) => s.engine);
  const info = useApp((s) => s.info);
  const status = useApp((s) => s.status);
  const settings = useApp((s) => s.settings);
  const models = useApp((s) => s.models);
  const selected = useApp((s) => s.selected);
  const startBusy = useApp((s) => s.startBusy);
  const start = useApp((s) => s.start);
  const stop = useApp((s) => s.stop);

  const meta = PAGE_META[page] ?? PAGE_META.voices;
  const selectedModel = models.find((m) => m.id === selected) ?? null;
  const ready = engine?.phase === 'ready';
  const engineState = status?.state ?? 'stopped';

  const sm = status?.shared_models;
  const baseReady = sm
    ? sm.hubert.state === 'ready' && sm.rmvpe.state === 'ready'
    : !!info?.shared_models?.hubert && !!info?.shared_models?.rmvpe;
  let embedderReady = true;
  if (selectedModel && selectedModel.embedder && selectedModel.embedder !== 'contentvec') {
    const entry = sm?.embedders?.find((e) => e.name === selectedModel.embedder);
    embedderReady = entry ? entry.state === 'ready' : false;
  }
  const modelsReady = baseReady && embedderReady;

  let disabledReason = '';
  if (!selectedModel) disabledReason = 'Select a voice first';
  else if (!ready) disabledReason = 'The voice engine is starting…';
  else if (!modelsReady) disabledReason = 'Required AI models are still downloading…';
  else if (engineState === 'loading') disabledReason = 'The engine is building the voice…';

  const loading = engineState === 'loading';
  const running = engineState === 'running';
  const errored = engineState === 'error';
  const canStart = ready && !!selectedModel && modelsReady && !loading && !startBusy && !!status;

  const chunkMs = (status?.engine?.chunk_sec ?? 0.08) * 1000;
  const procP50 = status?.perf?.proc_ms_p50 ?? 0;
  const procP99 = status?.perf?.proc_ms_p99 ?? 0;
  const perfTight = running && (procP99 > chunkMs || (status?.perf?.deadline_misses ?? 0) > 0);
  const latency = latencyEstimateMs(status);
  const backend = status?.engine?.backend ?? settings?.global.backend ?? info?.recommended_backend ?? 'cpu';

  return (
    <header className="flex items-start justify-between gap-4 px-8 pt-6 pb-5">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-white">
          {meta.title}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">{meta.subtitle}</p>
      </div>

      <div className="flex shrink-0 items-center gap-2.5 pt-1.5">
        {running ? (
          <>
            <div className="flex h-9 items-center gap-2.5 rounded-xl border border-white/8 bg-white/[0.035] px-3">
              <MiniMeter label="IN" db={status?.input_level_db ?? -120} />
              <div className="h-4 w-px bg-white/10" />
              <MiniMeter label="OUT" db={status?.output_level_db ?? -120} />
            </div>
            <div
              className={cn(
                'flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium tabular-nums',
                perfTight
                  ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                  : 'border-white/8 bg-white/[0.035] text-zinc-300',
              )}
              title={`Processing time per block — median ${procP50.toFixed(1)} ms, 99th percentile ${procP99.toFixed(1)} ms, chunk ${chunkMs.toFixed(0)} ms. Deadline misses: ${status?.perf?.deadline_misses ?? 0}.`}
            >
              <Activity className="size-3.5 text-violet-300" />
              {backendLabel(backend)}
              <span className="text-zinc-600">·</span>
              {procP50.toFixed(0)} ms
              <span className="text-zinc-500">/ {chunkMs.toFixed(0)} ms</span>
            </div>
            {latency !== null ? (
              <div
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-white/8 bg-white/[0.035] px-3 text-xs font-medium text-zinc-300 tabular-nums xl:flex"
                title="Estimated mouth-to-ear delay: chunk wait + crossfade/SOLA + audio device buffers and queues."
              >
                <Gauge className="size-3.5 text-fuchsia-300" />
                ~{Math.round(latency)} ms delay
              </div>
            ) : null}
          </>
        ) : (
          <div
            className={cn(
              'flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-medium',
              errored
                ? 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                : loading
                  ? 'border-amber-400/25 bg-amber-500/10 text-amber-200'
                  : 'border-white/8 bg-white/[0.035] text-zinc-400',
            )}
          >
            <span
              className={cn(
                'size-2 rounded-full',
                errored ? 'bg-rose-400' : loading ? 'animate-pulse-soft bg-amber-400' : 'bg-zinc-500',
              )}
            />
            {errored ? 'Engine error' : loading ? 'Building voice…' : 'Stopped'}
          </div>
        )}

        {running ? (
          <button
            type="button"
            onClick={() => void stop()}
            disabled={startBusy}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-5 text-sm font-semibold text-rose-100 transition-all hover:border-rose-300/60 hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 disabled:opacity-50"
          >
            {startBusy ? <Spinner className="size-4" /> : <Square className="size-3.5 fill-current" />}
            Stop voice
          </button>
        ) : loading ? (
          <button
            type="button"
            disabled
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/8 px-5 text-sm font-semibold text-zinc-300"
          >
            <Spinner className="size-4" />
            Starting…
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void start()}
            disabled={!canStart}
            title={disabledReason || 'Start voice changing'}
            className="btn-gradient inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 disabled:pointer-events-none disabled:opacity-45"
          >
            {errored ? <RotateCw className="size-4" /> : <Mic className="size-4" />}
            {errored ? 'Retry' : 'Start voice'}
          </button>
        )}
      </div>
    </header>
  );
}
