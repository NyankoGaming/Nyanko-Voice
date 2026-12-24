import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AudioLines,
  Download,
  ExternalLink,
  Plus,
  Search,
  SearchX,
  Sparkles,
  TriangleAlert,
  UploadCloud,
} from 'lucide-react';
import { useApp } from '../store';
import { api, host } from '../lib/api';
import { formatBytes, sampleRateLabel } from '../lib/format';
import type { Model, SampleModel } from '../types';
import { VoiceCard } from '../components/VoiceCard';
import { Inspector } from '../components/Inspector';
import { Badge, Button, Modal, ModalClose, ProgressBar, Spinner } from '../components/ui';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { NyankoMark } from '../components/Logo';

function hasFiles(e: DragEvent | globalThis.DragEvent): boolean {
  const dt = e.dataTransfer;
  if (!dt) return false;
  return Array.from(dt.types ?? []).includes('Files');
}

/* ------------------------------------------------------------------ */
/* Sample voices (official VC Client demo models, user-initiated)      */
/* ------------------------------------------------------------------ */

function SampleVoices({ more = false }: { more?: boolean }) {
  const toast = useApp((s) => s.toast);
  const refreshModels = useApp((s) => s.refreshModels);
  const [samples, setSamples] = useState<SampleModel[]>([]);
  const [startingId, setStartingId] = useState<string | null>(null);
  const installedCount = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.samples();
      setSamples(res.samples);
    } catch {
      /* samples are optional; stay quiet if unavailable */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const active = samples.some((s) => ['queued', 'downloading', 'installing'].includes(s.state));
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => void load(), 700);
    return () => clearInterval(t);
  }, [active, load]);

  useEffect(() => {
    const installed = samples.filter((s) => s.state === 'installed').length;
    if (installedCount.current !== null && installed > installedCount.current) {
      void refreshModels();
    }
    installedCount.current = installed;
  }, [samples, refreshModels]);

  const remaining = samples.filter((s) => s.state !== 'installed');
  if (!remaining.length) return null;

  const start = async (sample: SampleModel) => {
    setStartingId(sample.id);
    try {
      await api.downloadSample(sample.id);
      await load();
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div className={more ? 'mt-5 pb-2' : 'mt-6'}>
      <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 px-1">
        <Sparkles className="size-4 text-fuchsia-300" />
        <span className="text-[13px] font-semibold text-zinc-200">
          {more ? 'More sample voices' : 'No model yet? Try a sample voice'}
        </span>
        <span className="text-[11px] text-zinc-600">Downloaded on request from VC Client&apos;s official samples</span>
      </div>
      <div className="space-y-2">
        {remaining.map((sample) => {
          const prog = sample.progress;
          const inProgress = ['queued', 'downloading', 'installing'].includes(sample.state);
          const total = prog?.total || sample.bytes || 1;
          const pct = inProgress ? Math.min(100, ((prog?.bytes || 0) / total) * 100) : 0;
          const failed = sample.state === 'error';
          return (
            <div
              key={sample.id}
              className="panel flex items-center gap-3.5 rounded-2xl px-4 py-3.5"
            >
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500 via-purple-500 to-violet-500 text-white shadow-[0_8px_20px_-8px_rgba(192,38,211,0.8)]">
                <AudioLines className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-zinc-100">{sample.name}</span>
                  <Badge>{sampleRateLabel(sample.sample_rate)}</Badge>
                  {sample.has_f0 ? <Badge tone="cyan">F0</Badge> : null}
                  <span className="text-[11px] text-zinc-500">{formatBytes(sample.bytes)}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">
                  by {sample.credit || 'VC Client sample'}
                  {sample.terms_url ? (
                    <>
                      {' · '}
                      <button
                        type="button"
                        onClick={() => void host.openExternal(sample.terms_url!)}
                        className="inline-flex items-center gap-0.5 text-violet-300 underline-offset-2 hover:underline"
                      >
                        Terms of use
                        <ExternalLink className="size-3" />
                      </button>
                    </>
                  ) : null}
                </div>
                {inProgress ? (
                  <div className="mt-2">
                    <ProgressBar value={pct} className="h-1.5" />
                    <div className="mt-1 text-[11px] text-zinc-500">
                      {sample.state === 'installing'
                        ? 'Verifying and installing…'
                        : `Downloading ${formatBytes(prog?.bytes || 0)} of ${formatBytes(total)}`}
                    </div>
                  </div>
                ) : null}
                {failed ? (
                  <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-rose-300">
                    <TriangleAlert className="mt-0.5 size-3 shrink-0" />
                    {prog?.error || 'The download failed. Check your connection and try again.'}
                  </div>
                ) : null}
              </div>
              <div className="shrink-0">
                {inProgress ? (
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-violet-200">
                    <Spinner className="size-3.5" />
                    {Math.round(pct)}%
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={startingId === sample.id}
                    onClick={() => void start(sample)}
                  >
                    <Download className="size-3.5" />
                    {failed ? 'Retry' : 'Download'}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rename modal                                                        */
/* ------------------------------------------------------------------ */

function RenameModal({ model, onClose }: { model: Model; onClose: () => void }) {
  const renameModel = useApp((s) => s.renameModel);
  const [name, setName] = useState(model.name);
  const [description, setDescription] = useState(model.description || '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await renameModel(model.id, name, description);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal open onClose={busy ? () => {} : onClose} dismissible={!busy} className="max-w-md">
      <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Rename voice</h2>
          <p className="mt-0.5 text-xs text-zinc-500">Shown on the voice card and in the library.</p>
        </div>
        <ModalClose onClick={onClose} disabled={busy} />
      </div>
      <div className="space-y-3.5 px-6 py-4">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-zinc-200">Voice name</span>
          <input
            autoFocus
            type="text"
            value={name}
            maxLength={80}
            disabled={busy}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void save();
            }}
            className="glass-input h-10 w-full rounded-xl px-3 text-sm text-zinc-100"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-zinc-200">
            Description <span className="font-normal text-zinc-500">(optional)</span>
          </span>
          <input
            type="text"
            value={description}
            maxLength={120}
            disabled={busy}
            placeholder="A short note about this voice"
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void save();
            }}
            className="glass-input h-10 w-full rounded-xl px-3 text-sm text-zinc-100 placeholder:text-zinc-600"
          />
        </label>
      </div>
      <div className="flex justify-end gap-2.5 border-t border-white/6 bg-white/[0.02] px-6 py-4">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant="primary" onClick={() => void save()} loading={busy} disabled={!name.trim()}>
          Save changes
        </Button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function VoicesPage() {
  const models = useApp((s) => s.models);
  const selected = useApp((s) => s.selected);
  const status = useApp((s) => s.status);
  const selectModel = useApp((s) => s.selectModel);
  const openAddVoice = useApp((s) => s.openAddVoice);
  const deleteModel = useApp((s) => s.deleteModel);
  const removeIndex = useApp((s) => s.removeIndex);
  const attachIndex = useApp((s) => s.attachIndex);
  const attachIcon = useApp((s) => s.attachIcon);
  const toast = useApp((s) => s.toast);
  const info = useApp((s) => s.info);

  const [query, setQuery] = useState('');
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);

  const [renameTarget, setRenameTarget] = useState<Model | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Model | null>(null);
  const [removeIndexTarget, setRemoveIndexTarget] = useState<Model | null>(null);
  const [busy, setBusy] = useState(false);

  const iconInputRef = useRef<HTMLInputElement | null>(null);
  const indexInputRef = useRef<HTMLInputElement | null>(null);
  const pendingIdRef = useRef<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q),
    );
  }, [models, query]);

  const running = status?.state === 'running';

  const onDragEnter = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    dragDepth.current += 1;
    setDragging(true);
  };
  const onDragLeave = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };
  const onDrop = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
  };

  const pickIconFor = (model: Model) => {
    pendingIdRef.current = model.id;
    iconInputRef.current?.click();
  };
  const pickIndexFor = (model: Model) => {
    pendingIdRef.current = model.id;
    indexInputRef.current?.click();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    const ok = await deleteModel(deleteTarget.id);
    setBusy(false);
    if (ok) setDeleteTarget(null);
  };

  const confirmRemoveIndex = async () => {
    if (!removeIndexTarget) return;
    setBusy(true);
    const ok = await removeIndex(removeIndexTarget.id);
    setBusy(false);
    if (ok) setRemoveIndexTarget(null);
  };

  return (
    <div
      className="relative flex h-full min-h-0 gap-5 px-8 pb-6"
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={(e) => {
        if (hasFiles(e)) e.preventDefault();
      }}
      onDrop={onDrop}
    >
      <input
        ref={iconInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const id = pendingIdRef.current;
          e.target.value = '';
          if (!file || !id) return;
          if (!/\.(png|jpe?g|webp)$/i.test(file.name)) {
            toast('error', 'Cover image must be a PNG, JPG, or WebP file.');
            return;
          }
          if (file.size > (info?.max_icon_bytes ?? 2 * 1024 * 1024)) {
            toast('error', 'Cover image is too large. Maximum size is 2 MB.');
            return;
          }
          void attachIcon(id, file);
        }}
      />
      <input
        ref={indexInputRef}
        type="file"
        accept=".index"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const id = pendingIdRef.current;
          e.target.value = '';
          if (!file || !id) return;
          if (!file.name.toLowerCase().endsWith('.index')) {
            toast('error', 'Index files must end with .index (Faiss IVF Flat).');
            return;
          }
          void attachIndex(id, file);
        }}
      />

      {/* ---- left column: search + cards ---- */}
      <div className="min-w-0 flex-1 overflow-y-auto pr-1">
        {models.length > 0 ? (
          <div className="mb-4 flex items-center gap-2.5">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search your voices…"
                aria-label="Search voices"
                className="glass-input h-10 w-full rounded-xl pr-9 pl-10 text-sm text-zinc-100 placeholder:text-zinc-600"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-white/8 hover:text-white"
                >
                  Clear
                </button>
              ) : null}
            </div>
            <Button variant="primary" onClick={() => openAddVoice()} className="shrink-0">
              <Plus className="size-4" strokeWidth={2.5} />
              Add voice
            </Button>
          </div>
        ) : null}

        {models.length === 0 ? (
          <div className="mx-auto max-w-2xl pt-2">
            <div className="panel relative overflow-hidden rounded-3xl px-8 pt-9 pb-8 text-center">
              <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[420px] -translate-x-1/2 rounded-full bg-violet-500/20 blur-3xl" />
              <div className="relative mx-auto flex size-20 items-center justify-center rounded-3xl border border-white/10 bg-gradient-to-b from-white/8 to-transparent shadow-[0_18px_50px_-20px_rgba(139,92,246,0.7)]">
                <NyankoMark className="size-12" />
              </div>
              <h2 className="relative mt-5 font-display text-2xl font-semibold tracking-tight text-white">
                Your voice library is empty
              </h2>
              <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
                Add an RVC v2 model file (<span className="font-medium text-zinc-200">.pth</span>) to get started. Drop
                files anywhere in this window, or browse your PC. An optional{' '}
                <span className="font-medium text-zinc-200">.index</span> file and cover image make it even better.
              </p>
              <div className="relative mt-6 flex items-center justify-center gap-2.5">
                <Button variant="primary" size="lg" onClick={() => openAddVoice()}>
                  <UploadCloud className="size-4" />
                  Add your first voice
                </Button>
              </div>
              <div className="relative mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-zinc-600">
                <span>RVC v2 · 32 / 40 / 48 kHz</span>
                <span>Files stay on this PC</span>
                <span>Add voices you have permission to use</span>
              </div>
            </div>
            <SampleVoices />
          </div>
        ) : filtered.length === 0 ? (
          <div className="panel mt-2 flex flex-col items-center rounded-3xl px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-white/5 text-zinc-500">
              <SearchX className="size-5" />
            </div>
            <div className="mt-3 font-display text-base font-semibold text-zinc-200">No voices match “{query}”</div>
            <p className="mt-1 text-xs text-zinc-500">Try a different name, or clear the search.</p>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => setQuery('')}>
              Clear search
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 pb-2 [grid-template-columns:repeat(auto-fill,minmax(236px,1fr))]">
              {filtered.map((model) => (
                <VoiceCard
                  key={model.id}
                  model={model}
                  selected={selected === model.id}
                  running={running && selected === model.id}
                  onSelect={() => void selectModel(model.id)}
                  onRename={() => setRenameTarget(model)}
                  onChangeIcon={() => pickIconFor(model)}
                  onReplaceIndex={() => pickIndexFor(model)}
                  onRemoveIndex={() => setRemoveIndexTarget(model)}
                  onDelete={() => setDeleteTarget(model)}
                />
              ))}
              <button
                type="button"
                onClick={() => openAddVoice()}
                className="group flex min-h-[214px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/12 bg-white/[0.015] p-4 text-zinc-500 transition-all duration-200 hover:border-violet-400/45 hover:bg-violet-500/[0.06] hover:text-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] transition-all group-hover:scale-105 group-hover:border-violet-400/40 group-hover:bg-violet-500/15">
                  <Plus className="size-5" strokeWidth={2.2} />
                </span>
                <span className="text-sm font-medium">Add another voice</span>
                <span className="-mt-2 text-center text-[11px] leading-relaxed text-zinc-600">
                  Drop a .pth file here, or click to browse
                </span>
              </button>
            </div>
            {!query.trim() ? <SampleVoices more /> : null}
          </>
        )}
      </div>

      {/* ---- right column: inspector ---- */}
      <div className="w-[340px] shrink-0 overflow-y-auto pb-2">
        <Inspector />
      </div>

      {/* ---- drop overlay ---- */}
      {dragging ? (
        <div className="pointer-events-none absolute inset-3 z-40 flex items-center justify-center rounded-3xl border-2 border-dashed border-violet-300/70 bg-[#0b0916]/85 backdrop-blur-md animate-fade-in">
          <div className="text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-[0_20px_50px_-16px_rgba(168,85,247,0.9)]">
              <UploadCloud className="size-8" />
            </div>
            <div className="mt-4 font-display text-xl font-semibold text-white">Drop to add a voice</div>
            <p className="mt-1 text-sm text-zinc-400">.pth model, optional .index file and cover image</p>
          </div>
        </div>
      ) : null}

      {renameTarget ? <RenameModal model={renameTarget} onClose={() => setRenameTarget(null)} /> : null}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this voice?"
        body={
          <>
            <span className="font-medium text-zinc-200">{deleteTarget?.name}</span> will be removed from your library,
            along with its index and cover image. The original files you imported are not touched.
          </>
        }
        confirmLabel="Delete voice"
        danger
        busy={busy}
        onCancel={() => !busy && setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />

      <ConfirmDialog
        open={!!removeIndexTarget}
        title="Remove index file?"
        body={
          <>
            <span className="font-medium text-zinc-200">{removeIndexTarget?.name}</span> will keep working without its
            index, but may sound less close to the original voice. You can add an index again from the card menu.
          </>
        }
        confirmLabel="Remove index"
        danger
        busy={busy}
        onCancel={() => !busy && setRemoveIndexTarget(null)}
        onConfirm={() => void confirmRemoveIndex()}
      />
    </div>
  );
}
