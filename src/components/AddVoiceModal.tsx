import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  CheckCircle2,
  Database,
  FileAudio2,
  Image as ImageIcon,
  TriangleAlert,
  UploadCloud,
  X,
} from 'lucide-react';
import { useApp } from '../store';
import { cn, formatBytes, modelNameFromFile } from '../lib/format';
import { Button, Modal, ModalClose, ProgressBar } from './ui';

const ICON_RE = /\.(png|jpe?g|webp)$/i;
const DEFAULT_MAX_ICON = 2 * 1024 * 1024;

interface Picked {
  pth: File | null;
  index: File | null;
  icon: File | null;
}

function classifyFiles(files: File[]): { picked: Picked; ignored: string[] } {
  const picked: Picked = { pth: null, index: null, icon: null };
  const ignored: string[] = [];
  for (const f of files) {
    const lower = f.name.toLowerCase();
    if (lower.endsWith('.pth')) {
      if (!picked.pth) picked.pth = f;
      else ignored.push(f.name);
    } else if (lower.endsWith('.index')) {
      if (!picked.index) picked.index = f;
      else ignored.push(f.name);
    } else if (ICON_RE.test(lower)) {
      if (!picked.icon) picked.icon = f;
      else ignored.push(f.name);
    } else {
      ignored.push(f.name);
    }
  }
  return { picked, ignored };
}

function FileRow({
  icon,
  label,
  file,
  onRemove,
  removable = true,
  meta,
  preview,
}: {
  icon: React.ReactNode;
  label: string;
  file: File;
  onRemove?: () => void;
  removable?: boolean;
  meta?: string;
  preview?: string | null;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.035] px-3 py-2.5">
      {preview ? (
        <img src={preview} alt="" className="size-9 shrink-0 rounded-lg object-cover ring-1 ring-white/10" />
      ) : (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-200">
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium text-zinc-100">{file.name}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0 text-[11px] whitespace-nowrap text-zinc-500">
          <span>{label}</span>
          <span className="text-zinc-700">·</span>
          <span>{formatBytes(file.size)}</span>
          {meta ? (
            <>
              <span className="text-zinc-700">·</span>
              <span className="text-emerald-300">{meta}</span>
            </>
          ) : null}
        </div>
      </div>
      {removable && onRemove ? (
        <button
          type="button"
          aria-label={`Remove ${label}`}
          onClick={onRemove}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white/8 hover:text-white"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

function AddVoiceForm({ initialFiles }: { initialFiles: File[] }) {
  const close = useApp((s) => s.closeAddVoice);
  const addVoice = useApp((s) => s.addVoice);
  const info = useApp((s) => s.info);
  const maxIconBytes = info?.max_icon_bytes ?? DEFAULT_MAX_ICON;

  const [picked, setPicked] = useState<Picked>(() => classifyFiles(initialFiles).picked);
  const [ignored, setIgnored] = useState<string[]>(() => classifyFiles(initialFiles).ignored);
  const [name, setName] = useState(() => (classifyFiles(initialFiles).picked.pth ? modelNameFromFile(classifyFiles(initialFiles).picked.pth!.name) : ''));
  const [nameTouched, setNameTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [partial, setPartial] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const anyInput = useRef<HTMLInputElement | null>(null);
  const indexInput = useRef<HTMLInputElement | null>(null);
  const iconInput = useRef<HTMLInputElement | null>(null);

  const busy = stage !== null;
  const locked = busy || partial;

  const iconPreview = useMemo(() => (picked.icon ? URL.createObjectURL(picked.icon) : null), [picked.icon]);
  useEffect(() => {
    return () => {
      if (iconPreview) URL.revokeObjectURL(iconPreview);
    };
  }, [iconPreview]);

  const takeFiles = (files: File[]) => {
    if (!files.length || locked) return;
    const { picked: next, ignored: skipped } = classifyFiles(files);
    setIgnored(skipped);
    setSubmitError(null);
    setErrors([]);
    if (next.pth && !nameTouched) setName(modelNameFromFile(next.pth.name));
    setPicked({
      pth: next.pth ?? picked.pth,
      index: next.index ?? picked.index,
      icon: next.icon ?? picked.icon,
    });
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (e.dataTransfer?.files?.length) takeFiles(Array.from(e.dataTransfer.files));
  };

  const validate = (): string[] => {
    const list: string[] = [];
    if (!picked.pth) list.push('Choose an RVC v2 model file (.pth) to continue.');
    if (!name.trim()) list.push('Give this voice a name.');
    if (picked.index && !picked.index.name.toLowerCase().endsWith('.index')) {
      list.push('The index file must end with .index (Faiss IVF Flat, added_*.index).');
    }
    if (picked.icon) {
      if (!ICON_RE.test(picked.icon.name)) {
        list.push('The cover image must be a PNG, JPG, or WebP file.');
      } else if (picked.icon.size > maxIconBytes) {
        list.push(`The cover image is too large (${formatBytes(picked.icon.size)}). Maximum is ${formatBytes(maxIconBytes)}.`);
      }
    }
    return list;
  };

  const submit = async () => {
    const list = validate();
    setErrors(list);
    setSubmitError(null);
    if (list.length || !picked.pth) return;

    setStage('Uploading model file…');
    try {
      await addVoice({
        pth: picked.pth,
        index: picked.index,
        icon: picked.icon,
        name: name.trim(),
        description: description.trim(),
        onStage: (s) => setStage(s),
      });
      setStage(null);
      close();
    } catch (err) {
      setStage(null);
      const message = err instanceof Error ? err.message : String(err);
      if (/was added, but/.test(message)) {
        setPartial(true);
        setSubmitError(message);
      } else {
        setSubmitError(message);
      }
    }
  };

  return (
    <>
      <div className="flex items-start justify-between gap-4 border-b border-white/6 px-6 py-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Add a voice</h2>
          <p className="mt-1 text-[13px] text-zinc-500">
            Bring your own RVC v2 model. Files stay on this PC.
          </p>
        </div>
        <ModalClose onClick={close} disabled={busy} />
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        <input
          ref={anyInput}
          type="file"
          multiple
          accept=".pth,.index,.png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) takeFiles(Array.from(e.target.files));
            e.target.value = '';
          }}
        />
        <input
          ref={indexInput}
          type="file"
          accept=".index"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) takeFiles([f]);
            e.target.value = '';
          }}
        />
        <input
          ref={iconInput}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) takeFiles([f]);
            e.target.value = '';
          }}
        />

        <div
          role="button"
          tabIndex={0}
          onClick={() => !locked && anyInput.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !locked) {
              e.preventDefault();
              anyInput.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!locked) setDragging(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            setDragging(false);
          }}
          onDrop={onDrop}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-6 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60',
            dragging
              ? 'border-violet-300/80 bg-violet-500/15'
              : 'border-white/15 bg-white/[0.025] hover:border-violet-400/50 hover:bg-violet-500/[0.07]',
            locked && 'pointer-events-none opacity-60',
          )}
        >
          <div className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/20 text-violet-200 ring-1 ring-violet-400/25">
            <UploadCloud className="size-5" />
          </div>
          <div className="mt-3 text-sm font-medium text-zinc-100">
            {dragging ? 'Drop files to add them' : 'Drag & drop your model files here'}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            or <span className="font-medium text-violet-300">click to browse</span> — .pth model, optional .index and cover image
          </div>
        </div>

        {picked.pth ? (
          <FileRow
            icon={<FileAudio2 className="size-4" />}
            label="RVC v2 model"
            file={picked.pth}
            onRemove={locked ? undefined : () => setPicked((p) => ({ ...p, pth: null }))}
            removable={!locked}
          />
        ) : null}

        <div className="grid gap-2.5 sm:grid-cols-2">
          {picked.index ? (
            <FileRow
              icon={<Database className="size-4" />}
              label="Index (optional)"
              file={picked.index}
              removable={!locked}
              onRemove={locked ? undefined : () => setPicked((p) => ({ ...p, index: null }))}
            />
          ) : (
            <button
              type="button"
              disabled={locked}
              onClick={() => indexInput.current?.click()}
              className="flex items-center gap-3 rounded-xl border border-dashed border-white/12 px-3 py-2.5 text-left transition-colors hover:border-violet-400/40 hover:bg-white/[0.03] disabled:opacity-50"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/5 text-zinc-400">
                <Database className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-zinc-300">Add .index file</div>
                <div className="text-[11px] text-zinc-500">Optional · improves similarity</div>
              </div>
            </button>
          )}

          {picked.icon ? (
            <FileRow
              icon={<ImageIcon className="size-4" />}
              label="Cover image"
              file={picked.icon}
              preview={iconPreview}
              removable={!locked}
              onRemove={locked ? undefined : () => setPicked((p) => ({ ...p, icon: null }))}
            />
          ) : (
            <button
              type="button"
              disabled={locked}
              onClick={() => iconInput.current?.click()}
              className="flex items-center gap-3 rounded-xl border border-dashed border-white/12 px-3 py-2.5 text-left transition-colors hover:border-violet-400/40 hover:bg-white/[0.03] disabled:opacity-50"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/5 text-zinc-400">
                <ImageIcon className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-zinc-300">Add cover image</div>
                <div className="text-[11px] text-zinc-500">Optional · PNG, JPG, WebP up to 2 MB</div>
              </div>
            </button>
          )}
        </div>

        {ignored.length > 0 ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Skipped {ignored.length === 1 ? 'unrecognized file' : 'extra files'}: {ignored.join(', ')}. Use one .pth model,
              one .index, and one cover image.
            </span>
          </div>
        ) : null}

        <div className="grid gap-3.5">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-zinc-200">Voice name</span>
            <input
              type="text"
              value={name}
              disabled={locked}
              maxLength={80}
              placeholder="e.g. Tsukuyomi, Announcer, Cat girl…"
              onChange={(e) => {
                setName(e.target.value);
                setNameTouched(true);
              }}
              className="glass-input h-10 w-full rounded-xl px-3 text-sm text-zinc-100 placeholder:text-zinc-600 disabled:opacity-60"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-zinc-200">
              Description <span className="font-normal text-zinc-500">(optional)</span>
            </span>
            <input
              type="text"
              value={description}
              disabled={locked}
              maxLength={120}
              placeholder="A short note, like the vibe or where you got it"
              onChange={(e) => setDescription(e.target.value)}
              className="glass-input h-10 w-full rounded-xl px-3 text-sm text-zinc-100 placeholder:text-zinc-600 disabled:opacity-60"
            />
          </label>
        </div>

        <p className="text-[11px] leading-relaxed text-zinc-600">
          RVC v2 models at 32 / 40 / 48 kHz are supported. RVC v1 models are not. Only add voices you have permission to
          use, and follow the model creator&apos;s license or terms.
        </p>

        {errors.length > 0 ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-xs leading-relaxed text-rose-200">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              {errors.map((e) => (
                <div key={e}>{e}</div>
              ))}
            </div>
          </div>
        ) : null}

        {submitError ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-xs leading-relaxed text-rose-200">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <div>
              <div>{submitError}</div>
              {partial ? (
                <div className="mt-1 text-rose-200/80">
                  You can close this window — the voice is already in your library, and you can attach the missing files
                  from its card menu.
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {stage ? (
          <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3.5 py-3">
            <div className="flex items-center justify-between text-xs font-medium text-violet-100">
              <span>{stage}</span>
              <span className="text-violet-300/70">Please keep this window open</span>
            </div>
            <ProgressBar value={0} indeterminate className="mt-2.5 h-1.5" />
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-white/6 bg-white/[0.02] px-6 py-4">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-zinc-600">
          {partial ? (
            <>
              <CheckCircle2 className="size-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">Voice saved to your library</span>
            </>
          ) : (
            <span className="truncate">Large models may take a few seconds to import.</span>
          )}
        </div>
        <div className="flex shrink-0 gap-2.5">
          {partial ? (
            <Button variant="primary" onClick={close}>
              Done
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={close} disabled={busy}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => void submit()} loading={busy} disabled={!picked.pth}>
                {busy ? 'Adding…' : 'Add voice'}
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  );
}

export function AddVoiceModal() {
  const request = useApp((s) => s.addVoiceRequest);
  const close = useApp((s) => s.closeAddVoice);

  return (
    <Modal open={!!request} onClose={close} dismissible={false} className="max-w-xl">
      {request ? <AddVoiceForm key={request.token} initialFiles={request.files} /> : null}
    </Modal>
  );
}
