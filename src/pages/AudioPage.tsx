import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Headphones,
  Info,
  Mic,
  RefreshCw,
  SlidersHorizontal,
  Speaker,
  TriangleAlert,
  Volume2,
  Waves,
} from 'lucide-react';
import { useApp } from '../store';
import { host, LINKS } from '../lib/api';
import {
  backendLabel,
  cn,
  formatDb,
  inputDevices,
  isVirtualDevice,
  levelToPercent,
  sortOutputDevices,
  virtualMicHint,
  findVirtualOutput,
} from '../lib/format';
import type { AudioDevice, Route } from '../types';
import { Badge, Button, Select, Slider, Spinner, Toggle } from '../components/ui';

function deviceLabel(devices: AudioDevice[], id: string | null, fallback = 'System default'): string {
  if (!id) return fallback;
  const found = devices.find((d) => d.id === id || d.name === id || d.device === id);
  return found ? found.name : id;
}

function LevelMeter({
  label,
  db,
  active,
  icon,
}: {
  label: string;
  db: number;
  active: boolean;
  icon: React.ReactNode;
}) {
  const pct = active ? levelToPercent(db) : 0;
  const silent = !active || db <= -119;
  return (
    <div className="flex-1">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[13px] font-medium text-zinc-200">
          <span className="text-zinc-500">{icon}</span>
          {label}
        </div>
        <span className={cn('text-xs font-semibold tabular-nums', silent ? 'text-zinc-600' : 'text-zinc-200')}>
          {active ? formatDb(db) : 'idle'}
        </span>
      </div>
      <div className="relative h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-75 ease-out',
            pct > 90
              ? 'bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-400'
              : pct > 65
                ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300'
                : 'bg-gradient-to-r from-emerald-400 to-teal-300',
          )}
          style={{ width: `${pct}%` }}
        />
        <div className="pointer-events-none absolute inset-0 flex justify-between px-[2px]">
          {Array.from({ length: 24 }).map((_, i) => (
            <span key={i} className="h-full w-px bg-[#0b0916]/60" />
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] font-medium text-zinc-600 tabular-nums">
        <span>−60 dB</span>
        <span>−30</span>
        <span>−12</span>
        <span>0 dB</span>
      </div>
    </div>
  );
}

function GainSlider({
  label,
  value,
  disabled,
  onCommit,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onCommit: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[13px] font-medium text-zinc-300">{label}</span>
        <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-xs font-semibold text-zinc-200 tabular-nums">
          {value > 0 ? '+' : ''}
          {value} dB
        </span>
      </div>
      <Slider
        ariaLabel={label}
        min={-60}
        max={24}
        step={1}
        value={value}
        disabled={disabled}
        onCommit={onCommit}
      />
    </div>
  );
}

export function AudioPage() {
  const devices = useApp((s) => s.devices);
  const route = useApp((s) => s.route);
  const status = useApp((s) => s.status);
  const settings = useApp((s) => s.settings);
  const setRoute = useApp((s) => s.setRoute);
  const patchGlobal = useApp((s) => s.patchGlobal);
  const refreshDevices = useApp((s) => s.refreshDevices);
  const info = useApp((s) => s.info);
  const engine = useApp((s) => s.engine);

  const [rescanning, setRescanning] = useState(false);
  const [copied, setCopied] = useState(false);

  const inputs = useMemo(() => inputDevices(devices), [devices]);
  const outputs = useMemo(() => sortOutputDevices(devices), [devices]);
  const virtualOut = useMemo(() => findVirtualOutput(devices), [devices]);

  if (!route) {
    return (
      <div className="flex h-full items-center justify-center px-8 pb-6">
        <Spinner className="size-6 text-violet-300" />
      </div>
    );
  }

  const engineReady = engine?.phase === 'ready';
  const running = status?.state === 'running';
  const loading = status?.state === 'loading';
  const networkMode = route.input === 'ws' || route.output === 'ws';
  const activeOut = route.output_device
    ? devices.find((d) => d.id === route.output_device || d.name === route.output_device) ?? null
    : null;
  const virtualActive = !networkMode && (isVirtualDevice(activeOut?.name) || isVirtualDevice(status?.output_device));
  const activeVirtual = activeOut && isVirtualDevice(activeOut.name) ? activeOut : virtualOut;
  const deviceError = status?.device_error ?? null;
  const monitorError = status?.monitor_error ?? null;
  const monitorWarning = status?.monitor_warning ?? null;
  const g = settings?.global;

  const ensureInputOption = route.input_device && !inputs.some((d) => d.id === route.input_device);
  const ensureOutputOption =
    route.output_device && !outputs.some((d) => d.id === route.output_device);
  const ensureMonitorOption =
    route.monitor_device && !outputs.some((d) => d.id === route.monitor_device);

  const rescan = async () => {
    setRescanning(true);
    const ok = await refreshDevices();
    setRescanning(false);
    if (ok) {
      useApp.getState().toast('info', 'Device list refreshed.');
    }
  };

  const copyHint = async () => {
    const hint = virtualMicHint(activeVirtual);
    try {
      await navigator.clipboard.writeText(hint);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const apply = (patch: Partial<Route>) => {
    void setRoute(patch);
  };

  return (
    <div className="h-full overflow-y-auto px-8 pb-8">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* ---------- signal flow ---------- */}
        <div className="panel rounded-3xl p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/20">
                <Mic className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">Microphone</div>
                <div className="truncate text-sm font-medium text-zinc-100">
                  {networkMode && route.input === 'ws'
                    ? 'Network input (WebSocket)'
                    : deviceLabel(devices, route.input_device, 'System default microphone')}
                </div>
              </div>
            </div>
            <ArrowRight className="size-4 shrink-0 text-zinc-600" />
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/25">
                <Waves className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">Voice engine</div>
                <div className="truncate text-sm font-medium text-zinc-100">
                  {running
                    ? `Running · ${backendLabel(status?.engine?.backend)}`
                    : loading
                      ? 'Building voice…'
                      : status?.state === 'error'
                        ? 'Error — check below'
                        : 'Idle · ready when you are'}
                </div>
              </div>
            </div>
            <ArrowRight className="size-4 shrink-0 text-zinc-600" />
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div
                className={cn(
                  'flex size-11 shrink-0 items-center justify-center rounded-2xl ring-1',
                  virtualActive
                    ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/25'
                    : 'bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-400/20',
                )}
              >
                {virtualActive ? <CheckCircle2 className="size-5" /> : <Speaker className="size-5" />}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
                  Output {virtualActive ? '· virtual mic' : ''}
                </div>
                <div className="truncate text-sm font-medium text-zinc-100">
                  {networkMode && route.output === 'ws'
                    ? 'Network output (WebSocket)'
                    : deviceLabel(devices, route.output_device, 'System default output')}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ---------- alerts ---------- */}
        {deviceError ? (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3.5 text-sm text-rose-100">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-rose-300" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">Could not open the {deviceError.direction || 'audio'} device</div>
              <div className="mt-0.5 text-[13px] leading-relaxed text-rose-200/85">
                {deviceError.message}
                {deviceError.suggest ? <span className="mt-1 block text-rose-200/70">{deviceError.suggest}</span> : null}
              </div>
            </div>
          </div>
        ) : null}

        {status?.state === 'error' && !deviceError ? (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3.5 text-sm text-rose-100">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-rose-300" />
            <div>
              <div className="font-semibold">The engine hit an error</div>
              <div className="mt-0.5 text-[13px] text-rose-200/85">
                {status.last_error || 'Something went wrong while starting the voice. Try picking your devices again.'}
              </div>
            </div>
          </div>
        ) : null}

        {networkMode ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3.5">
            <div className="flex items-start gap-3">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" />
              <div className="text-sm text-amber-100">
                <div className="font-semibold">The engine is in network mode</div>
                <div className="mt-0.5 text-[13px] text-amber-200/80">
                  Switch to microphone → speaker routing to use your real audio devices and a virtual microphone.
                </div>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={() => apply({ input: 'mic', output: 'speaker' })}>
              Use my microphone &amp; output
            </Button>
          </div>
        ) : null}

        {/* ---------- virtual mic status ---------- */}
        {virtualActive ? (
          <div className="rounded-2xl border border-emerald-400/25 bg-gradient-to-r from-emerald-500/12 via-emerald-500/[0.06] to-transparent p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
                  <CheckCircle2 className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-semibold text-white">Virtual microphone is live</h2>
                    <Badge tone="emerald">Output → {deviceLabel(devices, route.output_device || status?.output_device || '', 'virtual cable')}</Badge>
                  </div>
                  <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-zinc-300">
                    In Discord, games, or any voice chat, pick{' '}
                    <span className="font-semibold text-white">{virtualMicHint(activeVirtual)}</span> as the
                    microphone. Everything you say will come out in your selected voice.
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyHint()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10"
                    >
                      {copied ? <Check className="size-3.5 text-emerald-300" /> : <Copy className="size-3.5" />}
                      {copied ? 'Copied!' : `Copy “${virtualMicHint(activeVirtual)}”`}
                    </button>
                    <span className="text-[11px] text-zinc-500">
                      Tip: set this same device as your default input in Windows sound settings.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : virtualOut ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/25 bg-violet-500/10 px-4 py-3.5">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 size-4 shrink-0 text-violet-300" />
              <div className="text-sm text-violet-50">
                <div className="font-semibold">A virtual output is available: {virtualOut.name}</div>
                <div className="mt-0.5 text-[13px] text-violet-200/75">
                  Select it as your output so other apps can hear your changed voice.
                </div>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={() => apply({ output: 'speaker', output_device: virtualOut.id })}>
              Use {virtualOut.name.length > 26 ? `${virtualOut.name.slice(0, 24)}…` : virtualOut.name}
            </Button>
          </div>
        ) : (
          <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.08] p-5">
            <div className="flex items-start gap-3.5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/25">
                <TriangleAlert className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-semibold text-white">No virtual microphone detected</h2>
                <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-zinc-300">
                  To talk in Discord or games with your new voice, install a free virtual audio cable. Your changed voice
                  goes into the cable, and apps listen to the cable&apos;s other end as a microphone.
                </p>
                <div className="mt-3 grid gap-2 text-[13px] text-zinc-300 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-2.5">
                    <div className="text-[11px] font-semibold tracking-wide text-amber-200/90 uppercase">Option 1 · VB-CABLE</div>
                    <div className="mt-1 leading-relaxed text-zinc-300">
                      Free from VB-Audio. Install it, reboot if asked, then re-scan below. Pick{' '}
                      <span className="font-medium text-zinc-100">CABLE Input</span> as the output here and{' '}
                      <span className="font-medium text-zinc-100">CABLE Output</span> in Discord.
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-2.5">
                    <div className="text-[11px] font-semibold tracking-wide text-amber-200/90 uppercase">Already have one?</div>
                    <div className="mt-1 leading-relaxed text-zinc-300">
                      If MagicMic or VoiceMeeter is installed, start it so its virtual device becomes active, then re-scan.
                      Already installed VB-CABLE? Re-scan to pick up the new device.
                    </div>
                  </div>
                </div>
                <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                  <Button variant="primary" size="sm" onClick={() => void host.openExternal(LINKS.vbCable)}>
                    <ExternalLink className="size-3.5" />
                    Get VB-CABLE (free)
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => void rescan()} loading={rescanning}>
                    <RefreshCw className="size-3.5" />
                    Re-scan devices
                  </Button>
                  <span className="text-[11px] text-zinc-500">No drivers are installed automatically.</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------- devices ---------- */}
        <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
          <div className="panel rounded-3xl p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="size-4 text-violet-300" />
                <h2 className="font-display text-base font-semibold text-white">Audio devices</h2>
              </div>
              <button
                type="button"
                onClick={() => void rescan()}
                disabled={rescanning || !engineReady}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/8 bg-white/[0.035] px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/8 hover:text-white disabled:opacity-45"
              >
                {rescanning ? <Spinner className="size-3.5" /> : <RefreshCw className="size-3.5" />}
                Re-scan
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Changes apply instantly, even while voice changing is running.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center gap-2 text-[13px] font-medium text-zinc-200">
                  <Mic className="size-3.5 text-sky-300" />
                  Microphone (input)
                </div>
                <Select
                  ariaLabel="Microphone"
                  value={route.input === 'ws' ? '__ws__' : route.input_device ?? ''}
                  onChange={(v) => {
                    if (v === '__ws__') apply({ input: 'ws' });
                    else apply({ input: 'mic', input_device: v || null });
                  }}
                >
                  <option value="">System default microphone</option>
                  {ensureInputOption ? <option value={route.input_device!}>{route.input_device}</option> : null}
                  {inputs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.default_input ? '  (system default)' : ''}
                    </option>
                  ))}
                  <option value="__ws__">Network input (WebSocket) — advanced</option>
                </Select>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
                  Pick the mic you actually speak into. &ldquo;System default&rdquo; follows Windows, which may switch when you
                  plug in a headset.
                </p>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-2 text-[13px] font-medium text-zinc-200">
                  <Speaker className="size-3.5 text-fuchsia-300" />
                  Output (where the changed voice goes)
                </div>
                <Select
                  ariaLabel="Output device"
                  value={route.output === 'ws' ? '__ws__' : route.output_device ?? ''}
                  onChange={(v) => {
                    if (v === '__ws__') apply({ output: 'ws' });
                    else apply({ output: 'speaker', output_device: v || null });
                  }}
                >
                  <option value="">System default output</option>
                  {ensureOutputOption ? <option value={route.output_device!}>{route.output_device}</option> : null}
                  {outputs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {isVirtualDevice(d.name) ? '  ★ virtual mic' : d.default_output ? '  (system default)' : ''}
                    </option>
                  ))}
                  <option value="__ws__">Network output (WebSocket) — advanced</option>
                </Select>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
                  For Discord and games, choose a virtual output such as <span className="text-zinc-300">CABLE Input</span>.
                  To just test at home, pick your speakers or headphones.
                </p>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-2 text-[13px] font-medium text-zinc-200">
                  <Headphones className="size-3.5 text-emerald-300" />
                  Headphone monitoring <span className="font-normal text-zinc-500">(optional)</span>
                </div>
                <Select
                  ariaLabel="Monitor device"
                  value={route.monitor_device ?? ''}
                  onChange={(v) => apply({ monitor_device: v || null })}
                >
                  <option value="">Off — no monitoring</option>
                  {ensureMonitorOption ? <option value={route.monitor_device!}>{route.monitor_device}</option> : null}
                  {outputs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.default_output ? '  (system default)' : ''}
                    </option>
                  ))}
                </Select>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
                  Hear your changed voice in your own headphones. Use headphones — speakers can cause feedback. Choose a
                  different device than the virtual output.
                </p>
                {monitorError ? (
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                    {monitorError.message}
                  </div>
                ) : monitorWarning ? (
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                    {monitorWarning}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* ---------- meters & gains ---------- */}
          <div className="space-y-5">
            <div className="panel rounded-3xl p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Volume2 className="size-4 text-fuchsia-300" />
                  <h2 className="font-display text-base font-semibold text-white">Live levels</h2>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                    running
                      ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300'
                      : 'border-white/8 bg-white/[0.03] text-zinc-500',
                  )}
                >
                  <span className={cn('size-1.5 rounded-full', running ? 'bg-emerald-400' : 'bg-zinc-600')} />
                  {running ? 'Live' : 'Not running'}
                </span>
              </div>
              <div className="mt-4 space-y-4">
                <LevelMeter
                  label="Your microphone"
                  db={status?.input_level_db ?? -120}
                  active={running}
                  icon={<Mic className="size-4" />}
                />
                <LevelMeter
                  label="Changed voice"
                  db={status?.output_level_db ?? -120}
                  active={running}
                  icon={<Speaker className="size-4" />}
                />
              </div>
              {!running ? (
                <p className="mt-3.5 text-[11px] leading-relaxed text-zinc-500">
                  Start voice changing from the button at the top right, then speak into your mic to see the meters move.
                </p>
              ) : null}
            </div>

            <div className="panel rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-white">Volume &amp; gains</h2>
                {g ? <Badge>{formatDb(0)} = neutral</Badge> : null}
              </div>
              <div className="mt-4 space-y-4">
                <GainSlider
                  label="Input gain (your mic)"
                  value={g?.input_gain_db ?? 0}
                  disabled={!g}
                  onCommit={(v) => void patchGlobal({ input_gain_db: v })}
                />
                <GainSlider
                  label="Output gain (changed voice)"
                  value={g?.output_gain_db ?? 0}
                  disabled={!g}
                  onCommit={(v) => void patchGlobal({ output_gain_db: v })}
                />
                <GainSlider
                  label="Monitor gain (headphones)"
                  value={g?.monitor_gain_db ?? 0}
                  disabled={!g || !route.monitor_device}
                  onCommit={(v) => void patchGlobal({ monitor_gain_db: v })}
                />
                {!route.monitor_device ? (
                  <p className="-mt-1 text-[11px] text-zinc-500">Pick a monitoring device to unlock monitor gain.</p>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* ---------- advanced ---------- */}
        <div className="panel rounded-3xl p-5">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="size-4 text-zinc-400" />
            <h2 className="font-display text-base font-semibold text-white">Advanced device options</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            Exclusive mode lets the engine take sole control of a device for the lowest delay. Only enable it if nothing
            else is using that device — otherwise it will fail to open.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/6 bg-white/[0.025] px-4 py-3">
              <div>
                <div className="text-[13px] font-medium text-zinc-200">Exclusive microphone</div>
                <div className="mt-0.5 text-[11px] text-zinc-500">Use WASAPI exclusive mode for the input.</div>
              </div>
              <Toggle
                label="Exclusive microphone"
                checked={!!route.input_exclusive}
                disabled={networkMode || loading}
                onChange={(next) => apply({ input_exclusive: next })}
              />
            </div>
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/6 bg-white/[0.025] px-4 py-3">
              <div>
                <div className="text-[13px] font-medium text-zinc-200">Exclusive output</div>
                <div className="mt-0.5 text-[11px] text-zinc-500">Use WASAPI exclusive mode for the output.</div>
              </div>
              <Toggle
                label="Exclusive output"
                checked={!!route.output_exclusive}
                disabled={networkMode || loading}
                onChange={(next) => apply({ output_exclusive: next })}
              />
            </div>
          </div>
          {!info?.capabilities?.exclusive_mode ? (
            <p className="mt-3 text-[11px] text-zinc-500">
              Exclusive mode is not reported as available by this engine build; the toggles may have no effect.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
