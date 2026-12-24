import type { AudioDevice, EngineStatus } from '../types';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatBytes(bytes: number | null | undefined): string {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDb(db: number | null | undefined): string {
  if (db === null || db === undefined || !Number.isFinite(db) || db <= -119) return '−∞ dB';
  return `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

export function formatMs(ms: number | null | undefined, digits = 0): string {
  const n = Number(ms) || 0;
  return `${n.toFixed(digits)} ms`;
}

export function levelToPercent(db: number | null | undefined): number {
  if (db === null || db === undefined || !Number.isFinite(db)) return 0;
  // -60 dB .. 0 dB mapped to 0..100
  return clamp(((db + 60) / 60) * 100, 0, 100);
}

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

const GRADIENTS = [
  'from-violet-500 via-purple-500 to-fuchsia-500',
  'from-fuchsia-500 via-pink-500 to-rose-500',
  'from-sky-500 via-blue-500 to-indigo-500',
  'from-cyan-500 via-teal-500 to-emerald-500',
  'from-amber-500 via-orange-500 to-rose-500',
  'from-indigo-500 via-violet-500 to-pink-500',
  'from-emerald-500 via-teal-500 to-cyan-500',
  'from-rose-500 via-pink-500 to-purple-500',
];

export function gradientFor(seed: string): string {
  return GRADIENTS[hashString(seed) % GRADIENTS.length];
}

const VIRTUAL_RE = /(cable input|vb-audio|voicemeeter|magicmic|virtual audio|virtual cable|virtual mic|\bvac\b)/i;

export function isVirtualDevice(name: string | null | undefined): boolean {
  return VIRTUAL_RE.test(name || '');
}

export function inputDevices(devices: AudioDevice[]): AudioDevice[] {
  return devices.filter((d) => !!d.input);
}

export function outputDevices(devices: AudioDevice[]): AudioDevice[] {
  return devices.filter((d) => !!d.output);
}

export function findVirtualOutput(devices: AudioDevice[]): AudioDevice | null {
  const outs = outputDevices(devices);
  return outs.find((d) => isVirtualDevice(d.name)) || null;
}

/** Sorts virtual outputs first, then system default, then the rest. */
export function sortOutputDevices(devices: AudioDevice[]): AudioDevice[] {
  const outs = outputDevices(devices);
  return [...outs].sort((a, b) => {
    const av = isVirtualDevice(a.name) ? 0 : 1;
    const bv = isVirtualDevice(b.name) ? 0 : 1;
    if (av !== bv) return av - bv;
    const ad = a.default_output ? 0 : 1;
    const bd = b.default_output ? 0 : 1;
    if (ad !== bd) return ad - bd;
    return a.name.localeCompare(b.name);
  });
}

/** Best guess for the recording-side name of the virtual cable (what Discord shows as a microphone). */
export function virtualMicHint(device: AudioDevice | null): string {
  if (!device) return 'virtual microphone';
  const name = device.name || '';
  if (/cable input/i.test(name)) return 'CABLE Output';
  if (/voicemeeter/i.test(name)) return 'VoiceMeeter Output';
  if (/magicmic/i.test(name)) return 'Microphone (MagicMic Virtual Audio Device)';
  return device.device || name;
}

export function modelNameFromFile(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '');
  const cleaned = base.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || 'My voice';
}

export function formatPitch(semitones: number): string {
  if (!semitones) return '0 st';
  return `${semitones > 0 ? '+' : ''}${semitones} st`;
}

export function backendLabel(backend: string | null | undefined): string {
  switch (backend) {
    case 'directml':
      return 'DirectML';
    case 'cuda':
      return 'CUDA';
    case 'tensorrt':
      return 'TensorRT';
    case 'metal':
      return 'Metal';
    case 'cpu':
      return 'CPU';
    default:
      return backend || '—';
  }
}

export function latencyEstimateMs(status: EngineStatus | null): number | null {
  if (!status || !status.engine || status.state !== 'running') return null;
  const e = status.engine;
  const p = status.perf;
  return (
    e.latency_sec * 1000 +
    e.chunk_sec * 1000 +
    (p.input_queue_ms || 0) +
    (p.output_queue_ms || 0) +
    (p.device_in_delay_ms || 0) +
    (p.device_out_delay_ms || 0)
  );
}

export function sampleRateLabel(rate: number | null | undefined): string {
  if (!rate) return '—';
  return rate % 1000 === 0 ? `${rate / 1000} kHz` : `${(rate / 1000).toFixed(1)} kHz`;
}

export function embedderLabel(embedder: string | null | undefined): string | null {
  if (!embedder || embedder === 'contentvec') return null;
  return embedder
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
