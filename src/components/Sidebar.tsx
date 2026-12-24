import { AudioLines, PawPrint, RotateCw, Settings2, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useApp, type Page } from '../store';
import { backendLabel, cn } from '../lib/format';
import { Brand } from './Logo';

const NAV: Array<{ id: Page; label: string; icon: typeof AudioLines }> = [
  { id: 'voices', label: 'Voices', icon: AudioLines },
  { id: 'audio', label: 'Audio setup', icon: SlidersHorizontal },
  { id: 'settings', label: 'Settings', icon: Settings2 },
];

export function Sidebar() {
  const page = useApp((s) => s.page);
  const setPage = useApp((s) => s.setPage);
  const models = useApp((s) => s.models);
  const engine = useApp((s) => s.engine);
  const info = useApp((s) => s.info);
  const settings = useApp((s) => s.settings);
  const appInfo = useApp((s) => s.appInfo);
  const restartEngine = useApp((s) => s.restartEngine);
  const setOnboarding = useApp((s) => s.setOnboarding);

  const phase = engine?.phase ?? 'starting';
  const ready = phase === 'ready';
  const failed = phase === 'failed';
  const busy = phase === 'starting' || phase === 'restarting';

  return (
    <aside className="flex w-[228px] shrink-0 flex-col border-r border-white/6 bg-ink-900/70">
      <div className="px-5 pt-6 pb-5">
        <Brand />
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              className={cn(
                'group relative flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-150',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60',
                active
                  ? 'bg-gradient-to-r from-violet-500/25 via-fuchsia-500/10 to-transparent text-white'
                  : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100',
              )}
            >
              {active ? (
                <span className="absolute top-1/2 left-0 h-6 w-[3px] -translate-y-1/2 rounded-full bg-gradient-to-b from-violet-400 to-pink-400" />
              ) : null}
              <Icon
                className={cn(
                  'size-[18px] shrink-0 transition-colors',
                  active ? 'text-violet-300' : 'text-zinc-500 group-hover:text-zinc-300',
                )}
              />
              <span>{item.label}</span>
              {item.id === 'voices' && models.length > 0 ? (
                <span
                  className={cn(
                    'ml-auto rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                    active ? 'bg-violet-400/20 text-violet-200' : 'bg-white/6 text-zinc-500',
                  )}
                >
                  {models.length}
                </span>
              ) : null}
            </button>
          );
        })}

        <div className="pt-3">
          <div className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.14em] text-zinc-600 uppercase">
            Help
          </div>
          <button
            type="button"
            onClick={() => setOnboarding(true)}
            className="group flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
          >
            <Sparkles className="size-[18px] text-zinc-500 group-hover:text-violet-300" />
            Setup guide
          </button>
        </div>
      </nav>

      <div className="p-3">
        <div className="rounded-2xl border border-white/6 bg-white/[0.03] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
              Engine
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className={cn(
                  'size-2 rounded-full',
                  ready && 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]',
                  busy && 'animate-pulse-soft bg-amber-400',
                  failed && 'bg-rose-400',
                  phase === 'stopped' && 'bg-zinc-500',
                )}
              />
              <span
                className={cn(
                  'text-[11px] font-medium',
                  ready && 'text-emerald-300',
                  busy && 'text-amber-300',
                  failed && 'text-rose-300',
                  phase === 'stopped' && 'text-zinc-400',
                )}
              >
                {ready ? 'Ready' : failed ? 'Offline' : phase === 'restarting' ? 'Restarting' : phase === 'stopped' ? 'Stopped' : 'Starting'}
              </span>
            </span>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-[13px] font-medium text-zinc-200">
                VC Client {info?.version ?? engine?.version ?? '3.x'}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500">
                {ready ? backendLabel(settings?.global.backend ?? info?.default_backend) : 'Open-source engine'}
              </div>
            </div>
            {failed ? (
              <button
                type="button"
                onClick={() => void restartEngine()}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/15 px-2.5 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/25"
              >
                <RotateCw className="size-3.5" />
                Restart
              </button>
            ) : null}
          </div>

          <div className="mt-3 flex items-center gap-1.5 border-t border-white/5 pt-2.5 text-[11px] text-zinc-500">
            <PawPrint className="size-3.5 text-violet-400/80" />
            Free &amp; local · no subscription
          </div>
        </div>

        <div className="mt-2.5 px-1 text-[10px] text-zinc-600">
          Nyanko Voice Changer v{appInfo?.appVersion ?? '1.0.0'}
        </div>
      </div>
    </aside>
  );
}
