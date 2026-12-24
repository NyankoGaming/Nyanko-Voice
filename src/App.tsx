import { useEffect } from 'react';
import { FolderOpen, PawPrint, RotateCw, TriangleAlert } from 'lucide-react';
import { useApp } from './store';
import { host } from './lib/api';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Toasts } from './components/Toasts';
import { AddVoiceModal } from './components/AddVoiceModal';
import { Onboarding } from './components/Onboarding';
import { VoicesPage } from './pages/VoicesPage';
import { AudioPage } from './pages/AudioPage';
import { SettingsPage } from './pages/SettingsPage';
import { NyankoMark } from './components/Logo';
import { Button, Spinner } from './components/ui';

/** Shows the engine's last error right under the header, with quick recovery actions. */
function StatusBanner() {
  const status = useApp((s) => s.status);
  const startBusy = useApp((s) => s.startBusy);
  const start = useApp((s) => s.start);
  const setRoute = useApp((s) => s.setRoute);
  const setPage = useApp((s) => s.setPage);

  if (!status || status.state !== 'error') return null;
  const dev = status.device_error ?? null;
  const message = status.last_error || dev?.message || 'Something went wrong while starting the voice.';

  const resetAndStart = async (patch: Parameters<typeof setRoute>[0]) => {
    const ok = await setRoute(patch);
    if (ok) await start();
  };

  return (
    <div className="mx-8 mb-4 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-rose-300" />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-rose-50">The voice couldn&apos;t start</div>
          <div className="mt-0.5 text-[13px] leading-relaxed break-words text-rose-200/85">{message}</div>
          {dev?.suggest ? <div className="mt-1 text-xs leading-relaxed text-rose-200/70">{dev.suggest}</div> : null}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {dev?.direction === 'output' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void resetAndStart({ output: 'speaker', output_device: null })}
          >
            Reset output device
          </Button>
        ) : null}
        {dev?.direction === 'input' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void resetAndStart({ input: 'mic', input_device: null })}
          >
            Reset microphone
          </Button>
        ) : null}
        <Button size="sm" variant="secondary" onClick={() => setPage('audio')}>
          Audio setup
        </Button>
        <Button size="sm" variant="primary" loading={startBusy} onClick={() => void start()}>
          <RotateCw className="size-3.5" />
          Try again
        </Button>
      </div>
    </div>
  );
}

const ONBOARDING_KEY = 'nyanko.onboarding.v1';

function TitleStrip() {
  return (
    <div className="drag-region flex h-10 shrink-0 items-center gap-2 border-b border-white/5 bg-[#0a0814] px-4">
      <PawPrint className="size-3.5 text-violet-400/80" />
      <span className="text-[11px] font-medium tracking-wide text-zinc-500">Nyanko Voice Changer</span>
      <span className="ml-auto pr-[132px] text-[11px] text-zinc-600">RVC v2 · real-time</span>
    </div>
  );
}

function Splash({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="app-bg flex h-screen w-screen flex-col overflow-hidden text-zinc-100">
      <TitleStrip />
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="relative">
          <div className="absolute inset-0 rounded-[28px] bg-violet-500/35 blur-2xl" />
          <div className="relative animate-pulse-soft">
            <NyankoMark className="size-24 drop-shadow-[0_18px_40px_rgba(168,85,247,0.5)]" />
          </div>
        </div>
        <div className="mt-7 font-display text-2xl font-semibold tracking-tight text-white">
          Nyanko <span className="text-gradient">Voice Changer</span>
        </div>
        <div className="mt-3 flex items-center gap-2.5 text-sm text-zinc-400">
          <Spinner className="size-4 text-violet-300" />
          {title}
        </div>
        {detail ? <div className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-600">{detail}</div> : null}
      </div>
    </div>
  );
}

function EngineErrorScreen() {
  const engine = useApp((s) => s.engine);
  const restartEngine = useApp((s) => s.restartEngine);
  const logs = engine?.logs?.slice(-24) ?? [];

  return (
    <div className="app-bg flex h-screen w-screen flex-col overflow-hidden text-zinc-100">
      <TitleStrip />
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-8 py-10">
        <div className="panel-solid w-full max-w-2xl rounded-3xl p-7">
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/25">
              <TriangleAlert className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-xl font-semibold text-white">The voice engine couldn&apos;t start</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                {engine?.error || 'An unexpected error stopped the engine from starting.'}
              </p>
            </div>
          </div>

          {logs.length > 0 ? (
            <pre className="mt-5 max-h-56 overflow-auto rounded-2xl border border-white/8 bg-black/40 p-4 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-zinc-400 select-text">
              {logs.join('\n')}
            </pre>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Button variant="primary" onClick={() => void restartEngine()}>
              <RotateCw className="size-4" />
              Try again
            </Button>
            <Button variant="secondary" onClick={() => void host.openDataDir()}>
              <FolderOpen className="size-4" />
              Open data folder
            </Button>
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-zinc-600">
            If this keeps happening, make sure your antivirus isn&apos;t blocking <span className="text-zinc-400">vcclient-server.exe</span>{' '}
            inside the app&apos;s engine folder, then try again.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const init = useApp((s) => s.init);
  const engine = useApp((s) => s.engine);
  const page = useApp((s) => s.page);
  const loading = useApp((s) => s.loading);
  const info = useApp((s) => s.info);
  const loadError = useApp((s) => s.loadError);
  const hydrate = useApp((s) => s.hydrate);
  const onboardingOpen = useApp((s) => s.onboardingOpen);
  const setOnboarding = useApp((s) => s.setOnboarding);

  useEffect(() => {
    void init();
  }, [init]);

  // Accept files dropped anywhere in the window (opens the Add voice dialog).
  useEffect(() => {
    const isFileDrag = (e: globalThis.DragEvent) => {
      const dt = e.dataTransfer;
      return !!dt && Array.from(dt.types ?? []).includes('Files');
    };
    const onDragOver = (e: globalThis.DragEvent) => {
      if (isFileDrag(e)) e.preventDefault();
    };
    const onDrop = (e: globalThis.DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (!files.length) return;
      const state = useApp.getState();
      if (state.engine?.phase !== 'ready' || state.addVoiceRequest) return;
      state.openAddVoice(files);
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  // Show the setup guide on first launch.
  useEffect(() => {
    if (engine?.phase !== 'ready' || loading || onboardingOpen) return;
    let done = '';
    try {
      done = localStorage.getItem(ONBOARDING_KEY) ?? '';
    } catch {
      done = '1';
    }
    if (done === '1') return;
    const t = setTimeout(() => setOnboarding(true), 500);
    return () => clearTimeout(t);
  }, [engine?.phase, loading, onboardingOpen, setOnboarding]);

  const phase = engine?.phase;

  if (phase === 'failed') return <EngineErrorScreen />;

  if (!engine || phase === 'starting' || phase === 'restarting') {
    return (
      <Splash
        title={phase === 'restarting' ? 'Restarting the voice engine…' : 'Starting the voice engine…'}
        detail={engine?.error || 'Warming up the local RVC engine. This usually takes just a moment.'}
      />
    );
  }

  if (loading && !info) {
    return (
      <Splash
        title={loadError ? 'Could not load your library' : 'Loading your voice library…'}
        detail={loadError || undefined}
      />
    );
  }

  if (loadError && !info) {
    return (
      <div className="app-bg flex h-screen w-screen flex-col overflow-hidden text-zinc-100">
        <TitleStrip />
        <div className="flex flex-1 items-center justify-center px-8">
          <div className="panel-solid w-full max-w-md rounded-3xl p-7 text-center">
            <TriangleAlert className="mx-auto size-8 text-amber-300" />
            <h1 className="mt-3 font-display text-lg font-semibold text-white">Could not load your library</h1>
            <p className="mt-1.5 text-sm text-zinc-400">{loadError}</p>
            <Button variant="primary" className="mt-5" onClick={() => void hydrate()}>
              Try again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-bg flex h-screen w-screen overflow-hidden text-zinc-100">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TitleStrip />
        <Header />
        <StatusBanner />
        <main className="min-h-0 flex-1">
          {page === 'voices' ? <VoicesPage /> : null}
          {page === 'audio' ? <AudioPage /> : null}
          {page === 'settings' ? <SettingsPage /> : null}
        </main>
      </div>
      <AddVoiceModal />
      <Onboarding />
      <Toasts />
    </div>
  );
}
