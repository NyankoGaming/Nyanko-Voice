import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Mic,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Volume2,
} from 'lucide-react';
import { useApp } from '../store';
import { host, LINKS } from '../lib/api';
import { cn, findVirtualOutput } from '../lib/format';
import { Button, Modal, ModalClose } from './ui';
import { NyankoMark } from './Logo';

const STORAGE_KEY = 'nyanko.onboarding.v1';
const STEPS = ['Welcome', 'Virtual mic', 'Add a voice', 'Go live'];

export function Onboarding() {
  const open = useApp((s) => s.onboardingOpen);
  const setOpen = useApp((s) => s.setOnboarding);
  const devices = useApp((s) => s.devices);
  const route = useApp((s) => s.route);
  const models = useApp((s) => s.models);
  const selected = useApp((s) => s.selected);
  const setRoute = useApp((s) => s.setRoute);
  const refreshDevices = useApp((s) => s.refreshDevices);
  const setPage = useApp((s) => s.setPage);
  const openAddVoice = useApp((s) => s.openAddVoice);
  const start = useApp((s) => s.start);
  const status = useApp((s) => s.status);

  const [step, setStep] = useState(0);
  const [rescanning, setRescanning] = useState(false);

  const virtualOut = useMemo(() => findVirtualOutput(devices), [devices]);
  const outputIsVirtual = !!route && !!virtualOut && route.output_device === virtualOut.id;
  const running = status?.state === 'running';

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const finish = () => {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  const rescan = async () => {
    setRescanning(true);
    await refreshDevices();
    setRescanning(false);
  };

  if (!open) return null;

  const isLast = step === STEPS.length - 1;

  return (
    <Modal open onClose={finish} dismissible className="max-w-2xl">
      <div className="flex items-center justify-between gap-3 border-b border-white/6 px-6 py-4">
        <div className="flex items-center gap-3">
          <NyankoMark className="size-8" />
          <div>
            <div className="font-display text-sm font-semibold text-white">Setup guide</div>
            <div className="text-[11px] text-zinc-500">
              Step {step + 1} of {STEPS.length} · {STEPS[step]}
            </div>
          </div>
        </div>
        <ModalClose onClick={finish} />
      </div>

      <div className="flex items-center gap-1.5 px-6 pt-4">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(i)}
            className="group flex-1"
            aria-label={`Go to step ${i + 1}: ${label}`}
          >
            <div
              className={cn(
                'h-1.5 rounded-full transition-colors duration-200',
                i < step ? 'bg-violet-400/70' : i === step ? 'bg-gradient-to-r from-violet-400 to-pink-400' : 'bg-white/8 group-hover:bg-white/15',
              )}
            />
          </button>
        ))}
      </div>

      <div className="min-h-[330px] px-6 py-6">
        {step === 0 ? (
          <div className="flex h-full flex-col items-center text-center animate-fade-up">
            <div className="relative">
              <div className="absolute inset-0 rounded-3xl bg-violet-500/40 blur-2xl" />
              <NyankoMark className="relative size-20 drop-shadow-[0_14px_30px_rgba(168,85,247,0.5)]" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold tracking-tight text-white">
              Welcome to <span className="text-gradient">Nyanko Voice Changer</span>
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
              Change your voice live in Discord, games, and calls using RVC voice models — completely free and running
              on your own PC.
            </p>
            <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-3">
              {[
                { icon: <ShieldCheck className="size-4" />, title: 'Free & local', text: 'No subscription. Your audio never leaves this PC.' },
                { icon: <Sparkles className="size-4" />, title: 'RVC voices', text: 'Bring your own .pth models and tune each one.' },
                { icon: <Mic className="size-4" />, title: 'Works everywhere', text: 'A virtual mic lets Discord and games hear you.' },
              ].map((f) => (
                <div key={f.title} className="rounded-2xl border border-white/8 bg-white/[0.03] p-3.5 text-left">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-200">
                    {f.icon}
                  </div>
                  <div className="mt-2.5 text-[13px] font-semibold text-zinc-100">{f.title}</div>
                  <div className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{f.text}</div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="animate-fade-up">
            <h2 className="font-display text-xl font-semibold text-white">Set up a virtual microphone</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-zinc-400">
              Voice chat apps only listen to microphones. A virtual audio cable pretends to be one: Nyanko sends your
              changed voice into the cable, and Discord listens to the other end.
            </p>

            {virtualOut ? (
              <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-white">Virtual audio device found</div>
                    <div className="mt-0.5 text-[13px] text-zinc-300">{virtualOut.name}</div>
                    {outputIsVirtual ? (
                      <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                        <Check className="size-3.5" /> Already selected as the voice output
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        className="mt-3"
                        onClick={() => void setRoute({ output: 'speaker', output_device: virtualOut.id })}
                      >
                        Use it as the output
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
                  <div className="text-[11px] font-semibold tracking-[0.12em] text-violet-300 uppercase">Recommended · free</div>
                  <div className="mt-1 text-sm font-semibold text-white">Install VB-CABLE from VB-Audio</div>
                  <ol className="mt-2.5 space-y-1.5 text-[13px] leading-relaxed text-zinc-400">
                    <li>
                      <span className="font-semibold text-zinc-200">1.</span> Download and run the VB-CABLE installer, then
                      reboot if it asks.
                    </li>
                    <li>
                      <span className="font-semibold text-zinc-200">2.</span> Come back here and press <span className="text-zinc-200">Re-scan devices</span>.
                    </li>
                    <li>
                      <span className="font-semibold text-zinc-200">3.</span> Pick <span className="text-zinc-200">CABLE Input</span> as
                      Nyanko&apos;s output, and <span className="text-zinc-200">CABLE Output</span> as the microphone in Discord or
                      your game.
                    </li>
                  </ol>
                  <div className="mt-3.5 flex flex-wrap gap-2.5">
                    <Button variant="primary" size="sm" onClick={() => void host.openExternal(LINKS.vbCable)}>
                      <ExternalLink className="size-3.5" />
                      Get VB-CABLE (free)
                    </Button>
                    <Button variant="secondary" size="sm" loading={rescanning} onClick={() => void rescan()}>
                      <RefreshCw className="size-3.5" />
                      Re-scan devices
                    </Button>
                  </div>
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-500">
                  Already have MagicMic or VoiceMeeter? Open that app so its virtual device turns on, then re-scan. You can
                  skip this step for now and just test with headphones.
                </p>
              </div>
            )}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="animate-fade-up">
            <h2 className="font-display text-xl font-semibold text-white">Add a voice</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-zinc-400">
              Nyanko plays RVC v2 voice models. Add your own <span className="font-medium text-zinc-200">.pth</span> file —
              and optionally an <span className="font-medium text-zinc-200">.index</span> file and a cover image. You can
              also drag &amp; drop files straight onto the Voices page.
            </p>

            {models.length > 0 ? (
              <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {models.length} {models.length === 1 ? 'voice is' : 'voices are'} ready in your library
                    </div>
                    <div className="mt-0.5 text-[13px] text-zinc-300">
                      {selected ? 'A voice is selected — you can go live right away.' : 'Pick one on the Voices page to begin.'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-violet-400/35 bg-violet-500/[0.07] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-200">
                    <UploadCloud className="size-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">Your library is empty for now</div>
                    <div className="mt-0.5 text-[13px] leading-relaxed text-zinc-400">
                      Add a voice now, or try a sample voice later from the Voices page.
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      className="mt-3"
                      onClick={() => {
                        finish();
                        setPage('voices');
                        openAddVoice();
                      }}
                    >
                      <UploadCloud className="size-3.5" />
                      Add a voice…
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-white/6 bg-white/[0.025] px-3.5 py-3 text-[11px] leading-relaxed text-zinc-500">
              <span className="font-semibold text-zinc-300">Good to know:</span> RVC v2 models at 32, 40, or 48 kHz work.
              RVC v1 models are not supported. Only use models you have permission to use and follow their licenses.
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="animate-fade-up">
            <h2 className="font-display text-xl font-semibold text-white">You&apos;re ready to go live</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">Three quick steps every time you want to use a voice:</p>
            <div className="mt-5 space-y-2.5">
              {[
                {
                  icon: <Mic className="size-4" />,
                  title: 'Pick your microphone and output',
                  text: 'In Audio setup, choose the mic you speak into and a virtual output (or headphones to test).',
                },
                {
                  icon: <Sparkles className="size-4" />,
                  title: 'Select a voice and press Start voice',
                  text: 'Fine-tune pitch and index ratio on the right side of the Voices page. Settings save automatically.',
                },
                {
                  icon: <Volume2 className="size-4" />,
                  title: 'Choose the virtual cable in your chat app',
                  text: 'In Discord or your game, set the microphone to CABLE Output (or your virtual cable’s recording side).',
                },
              ].map((s, i) => (
                <div key={s.title} className="flex items-start gap-3 rounded-2xl border border-white/8 bg-white/[0.03] p-3.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-200">
                    {s.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <span className="text-[11px] font-bold text-violet-300">{i + 1}</span>
                      {s.title}
                    </div>
                    <div className="mt-0.5 text-xs leading-relaxed text-zinc-500">{s.text}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  finish();
                  setPage('audio');
                }}
              >
                Open Audio setup
              </Button>
              {selected && !running ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    finish();
                    setPage('voices');
                    void start();
                  }}
                >
                  Start voice now
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-white/6 bg-white/[0.02] px-6 py-4">
        <button
          type="button"
          onClick={finish}
          className="text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-300"
        >
          {isLast ? '' : 'Skip setup'}
        </button>
        <div className="flex items-center gap-2.5">
          {step > 0 ? (
            <Button variant="secondary" size="md" onClick={() => setStep((s) => Math.max(0, s - 1))}>
              <ArrowLeft className="size-4" />
              Back
            </Button>
          ) : null}
          {isLast ? (
            <Button variant="primary" size="md" onClick={finish}>
              <Check className="size-4" />
              Finish
            </Button>
          ) : (
            <Button variant="primary" size="md" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
              {step === 0 ? 'Get started' : 'Next'}
              <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
