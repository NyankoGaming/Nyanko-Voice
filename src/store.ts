import { create } from 'zustand';
import { api, ApiError, host, fileToPayload } from './lib/api';
import { backendLabel, modelNameFromFile, uid } from './lib/format';
import type {
  AppInfo,
  AudioDevice,
  EngineInfo,
  EngineState,
  EngineStatus,
  GlobalSettings,
  Model,
  ModelSettings,
  Route,
  Settings,
} from './types';

export type Page = 'voices' | 'audio' | 'settings';

export interface Toast {
  id: string;
  kind: 'success' | 'error' | 'info';
  message: string;
}

export interface AddVoiceRequest {
  files: File[];
  token: number;
}

export interface BackendFallback {
  from: string;
  to: string;
  message: string;
}

const FALLBACK_KEY = 'nyanko.backendFallback';

function readFallback(): BackendFallback | null {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BackendFallback;
    if (parsed && typeof parsed.from === 'string' && typeof parsed.to === 'string') return parsed;
  } catch {
    /* ignore */
  }
  return null;
}

// Errors that come from building the GPU graph (e.g. DirectML rejecting an operator on this PC).
const GPU_BUILD_ERROR_RE = /(dml|directml)/i;

// The engine can silently stop conversion when an audio route is switched back to the system
// default (input_device: null) while running. After a route change we reconcile once and resume.
let routeResumeEpoch = 0;

interface AppStore {
  // engine data
  engine: EngineState | null;
  info: EngineInfo | null;
  settings: Settings | null;
  models: Model[];
  selected: string | null;
  route: Route | null;
  devices: AudioDevice[];
  status: EngineStatus | null;
  appInfo: AppInfo | null;
  loading: boolean;
  loadError: string | null;

  // ui state
  page: Page;
  toasts: Toast[];
  addVoiceRequest: AddVoiceRequest | null;
  onboardingOpen: boolean;
  startBusy: boolean;
  backendFallback: BackendFallback | null;

  // lifecycle
  init: () => Promise<void>;
  hydrate: () => Promise<void>;

  // ui actions
  setPage: (page: Page) => void;
  toast: (kind: Toast['kind'], message: string) => void;
  dismissToast: (id: string) => void;
  openAddVoice: (files?: File[]) => void;
  closeAddVoice: () => void;
  setOnboarding: (open: boolean) => void;

  // engine actions
  selectModel: (id: string) => Promise<void>;
  patchModelSettings: (patch: Partial<ModelSettings>) => Promise<boolean>;
  patchGlobal: (patch: Record<string, unknown>) => Promise<boolean>;
  setRoute: (patch: Partial<Route>) => Promise<boolean>;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  restartEngine: () => Promise<void>;
  refreshDevices: () => Promise<boolean>;
  retrySharedModels: () => Promise<void>;
  refreshModels: () => Promise<void>;

  // model management
  addVoice: (input: {
    pth: File;
    index?: File | null;
    icon?: File | null;
    name: string;
    description?: string;
    onStage?: (stage: string) => void;
  }) => Promise<Model>;
  attachIndex: (modelId: string, file: File) => Promise<boolean>;
  attachIcon: (modelId: string, file: File) => Promise<boolean>;
  removeIndex: (modelId: string) => Promise<boolean>;
  removeIcon: (modelId: string) => Promise<boolean>;
  renameModel: (modelId: string, name: string, description?: string) => Promise<boolean>;
  deleteModel: (modelId: string) => Promise<boolean>;
}

function errText(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return String(err);
}

let unsubs: Array<() => void> | null = null;
let hydrateInFlight: Promise<void> | null = null;
let modelsRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let fallbackInFlight = false;

export const useApp = create<AppStore>((set, get) => {
  const doHydrate = async () => {
    try {
      const [infoRes, modelsRes, settingsRes, routeRes, devicesRes, status, appInfo] = await Promise.all([
        api.info(),
        api.models(),
        api.settings(),
        api.route(),
        api.devices(),
        api.status(),
        host.appInfo().catch(() => null),
      ]);
      let route = routeRes.route;
      let devices = devicesRes.devices;
      let healedDevice = false;
      // If a saved device vanished (unplugged, virtual cable removed, driver restarted), fall back
      // to the system default instead of failing on the next Start.
      if (status.state !== 'running' && status.state !== 'loading') {
        const ids = new Set(devices.map((d) => d.id));
        const patch: Partial<Route> = {};
        if (route.input === 'mic' && route.input_device && !ids.has(route.input_device)) patch.input_device = null;
        if (route.output === 'speaker' && route.output_device && !ids.has(route.output_device)) patch.output_device = null;
        if (route.monitor_device && !ids.has(route.monitor_device)) patch.monitor_device = null;
        if (Object.keys(patch).length > 0) {
          try {
            const fixed = await api.setRoute(patch);
            route = fixed.route;
            healedDevice = true;
          } catch {
            /* keep the saved route; the user can still fix it on the Audio setup page */
          }
        }
      }
      set({
        info: infoRes,
        models: modelsRes.models,
        selected: modelsRes.selected,
        settings: settingsRes.settings,
        route,
        devices,
        status,
        appInfo,
        loading: false,
        loadError: null,
      });
      if (healedDevice) {
        setTimeout(
          () =>
            get().toast(
              'info',
              'A saved audio device is no longer available, so that slot was reset to the system default.',
            ),
          600,
        );
      }
    } catch (err) {
      set({ loading: false, loadError: errText(err) });
    }
  };

  const scheduleModelsRefresh = () => {
    if (modelsRefreshTimer) return;
    modelsRefreshTimer = setTimeout(() => {
      modelsRefreshTimer = null;
      void get().refreshModels();
    }, 200);
  };

  const handleStatus = (status: EngineStatus) => {
    const prev = get().status;
    set({ status });
    if (!prev || prev.models_rev !== status.models_rev || prev.data_epoch !== status.data_epoch) {
      scheduleModelsRefresh();
    }

    // If a GPU backend cannot build the voice on this PC (e.g. DirectML rejects an operator),
    // switch to CPU once and retry automatically so the user isn't stuck.
    if (
      status.state === 'error' &&
      status.last_error &&
      !fallbackInFlight &&
      GPU_BUILD_ERROR_RE.test(status.last_error)
    ) {
      const backend = get().settings?.global.backend;
      if (backend && backend !== 'cpu') {
        const message = status.last_error;
        fallbackInFlight = true;
        void (async () => {
          try {
            const res = await api.patchSettings({ backend: 'cpu' });
            const fb: BackendFallback = { from: backend, to: 'cpu', message };
            try {
              localStorage.setItem(FALLBACK_KEY, JSON.stringify(fb));
            } catch {
              /* ignore */
            }
            set({ settings: res.settings, status: res.status ?? get().status, backendFallback: fb });
            get().toast(
              'info',
              `${backendLabel(backend)} could not build this voice on your PC, so Nyanko switched to the CPU backend and is retrying.`,
            );
            const st = await api.start();
            if (st) set({ status: st });
          } catch (err) {
            get().toast('error', errText(err));
          } finally {
            fallbackInFlight = false;
          }
        })();
      }
    }
  };

  const handleEngineState = (state: EngineState) => {
    const prev = get().engine;
    set({ engine: state });
    if (state.phase === 'ready' && (!prev || prev.phase !== 'ready')) {
      void get().hydrate();
    }
    if (state.phase === 'failed' && !get().status) {
      set({ loading: false });
    }
  };

  return {
    engine: null,
    info: null,
    settings: null,
    models: [],
    selected: null,
    route: null,
    devices: [],
    status: null,
    appInfo: null,
    loading: true,
    loadError: null,

    page: 'voices',
    toasts: [],
    addVoiceRequest: null,
    onboardingOpen: false,
    startBusy: false,
    backendFallback: readFallback(),

    init: async () => {
      if (!unsubs) {
        unsubs = [
          window.nyanko.onEngineState(handleEngineState),
          window.nyanko.onStatus(handleStatus),
        ];
      }
      try {
        const state = await host.engineState();
        set({ engine: state });
        if (state && state.phase === 'ready') {
          await get().hydrate();
        } else if (state && (state.phase === 'failed' || state.phase === 'stopped')) {
          set({ loading: false });
        }
      } catch (err) {
        set({ loading: false, loadError: errText(err) });
      }
    },

    hydrate: () => {
      if (!hydrateInFlight) {
        hydrateInFlight = doHydrate().finally(() => {
          hydrateInFlight = null;
        });
      }
      return hydrateInFlight;
    },

    setPage: (page) => set({ page }),

    toast: (kind, message) => {
      const id = uid('toast');
      set((s) => ({ toasts: [...s.toasts.slice(-3), { id, kind, message }] }));
      setTimeout(() => get().dismissToast(id), kind === 'error' ? 9000 : 5000);
    },

    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    openAddVoice: (files = []) => set({ addVoiceRequest: { files, token: Date.now() } }),
    closeAddVoice: () => set({ addVoiceRequest: null }),
    setOnboarding: (open) => set({ onboardingOpen: open }),

    selectModel: async (id) => {
      if (get().selected === id && get().settings?.model_id === id) return;
      try {
        const res = await api.selectModel(id);
        set((s) => ({
          selected: res.selected,
          settings: res.settings,
          status: res.status ?? s.status,
          models: s.models.map((m) =>
            m.id === res.selected && res.settings.model ? { ...m, settings: res.settings.model } : m,
          ),
        }));
      } catch (err) {
        get().toast('error', errText(err));
      }
    },

    patchModelSettings: async (patch) => {
      const prevSettings = get().settings;
      const prevModels = get().models;
      const selected = get().selected;
      // Optimistic update so sliders feel instant.
      if (prevSettings && prevSettings.model) {
        const merged = { ...prevSettings.model, ...patch };
        set({
          settings: { ...prevSettings, model: merged },
          models: prevModels.map((m) => (m.id === selected ? { ...m, settings: { ...m.settings, ...patch } } : m)),
        });
      }
      try {
        const res = await api.patchSettings(patch);
        set((s) => ({
          settings: res.settings,
          status: res.status ?? s.status,
          models: res.settings.model
            ? s.models.map((m) => (m.id === res.settings.model_id ? { ...m, settings: res.settings.model as ModelSettings } : m))
            : s.models,
        }));
        return true;
      } catch (err) {
        set({ settings: prevSettings, models: prevModels });
        get().toast('error', errText(err));
        return false;
      }
    },

    patchGlobal: async (patch) => {
      const prevSettings = get().settings;
      if (prevSettings) {
        set({
          settings: {
            ...prevSettings,
            global: { ...prevSettings.global, ...(patch as Partial<GlobalSettings>) },
          },
        });
      }
      try {
        const res = await api.patchSettings(patch);
        set((s) => ({ settings: res.settings, status: res.status ?? s.status }));
        return true;
      } catch (err) {
        set({ settings: prevSettings });
        get().toast('error', errText(err));
        return false;
      }
    },

    setRoute: async (patch) => {
      const prevStatus = get().status;
      const wasActive = prevStatus?.state === 'running' || prevStatus?.state === 'loading';
      // An audio-device error stops the engine until Start is called again; changing a device
      // setting (e.g. turning exclusive mode back off) should retry automatically.
      const wasDeviceError = prevStatus?.state === 'error' && !!prevStatus.device_error;
      const epoch = ++routeResumeEpoch;
      try {
        const res = await api.setRoute(patch);
        set((s) => {
          // A status event may have arrived while the PUT was in flight; never let the older
          // response snapshot overwrite a terminal state with a stale "running".
          const local = s.status;
          const fromRes = res.status ?? null;
          const stale = !!fromRes && !!local && (fromRes.state === 'running' || fromRes.state === 'loading') && (local.state === 'stopped' || local.state === 'error');
          return { route: res.route, status: stale ? local : (fromRes ?? local) };
        });
        if (wasActive || wasDeviceError) {
          const reconcile = async () => {
            if (epoch !== routeResumeEpoch) return;
            try {
              const st = await api.status();
              if (epoch !== routeResumeEpoch) return;
              const cur = get();
              if (cur.startBusy || cur.engine?.phase !== 'ready') return;
              const recoverable =
                (wasActive && st.state === 'stopped' && !st.last_error) ||
                (wasDeviceError && st.state === 'error' && !!st.device_error);
              if (recoverable) {
                set({ status: st });
                await get().start();
              } else if (st.state === 'error' && cur.status?.state !== 'error') {
                set({ status: st });
              }
            } catch {
              /* transient; the next status event will correct the UI */
            }
          };
          setTimeout(() => void reconcile(), 700);
          setTimeout(() => void reconcile(), 2000);
        }
        return true;
      } catch (err) {
        get().toast('error', errText(err));
        return false;
      }
    },

    start: async () => {
      if (get().startBusy) return;
      set({ startBusy: true });
      try {
        const st = await api.start();
        if (st) set({ status: st });
      } catch (err) {
        get().toast('error', errText(err));
      } finally {
        set({ startBusy: false });
      }
    },

    stop: async () => {
      if (get().startBusy) return;
      routeResumeEpoch += 1; // cancel any pending auto-resume from a route change
      set({ startBusy: true });
      try {
        const st = await api.stop();
        if (st) set({ status: st });
      } catch (err) {
        get().toast('error', errText(err));
      } finally {
        set({ startBusy: false });
      }
    },

    restartEngine: async () => {
      routeResumeEpoch += 1;
      try {
        const state = await host.restartEngine();
        set({ engine: state });
      } catch (err) {
        get().toast('error', errText(err));
      }
    },

    refreshDevices: async () => {
      try {
        const res = await api.devices();
        set({ devices: res.devices });
        return true;
      } catch (err) {
        get().toast('error', errText(err));
        return false;
      }
    },

    retrySharedModels: async () => {
      try {
        await api.downloadSharedModels();
        await get().hydrate();
      } catch (err) {
        get().toast('error', errText(err));
      }
    },

    refreshModels: async () => {
      try {
        const res = await api.models();
        const prevSelected = get().selected;
        set({ models: res.models, selected: res.selected });
        if (prevSelected !== res.selected) {
          const sres = await api.settings();
          set({ settings: sres.settings });
        }
      } catch {
        /* transient; next status frame will retry */
      }
    },

    addVoice: async ({ pth, index, icon, name, description, onStage }) => {
      onStage?.('Uploading model file…');
      const pthPayload = await fileToPayload(pth);
      const created = await api.uploadModel(name.trim() || modelNameFromFile(pth.name), pthPayload);
      let model = created.model;
      let step: 'index' | 'icon' | 'details' = 'index';
      try {
        if (index) {
          step = 'index';
          onStage?.('Attaching index file…');
          const idx = await api.uploadIndex(model.id, await fileToPayload(index));
          model = idx.model;
        }
        if (icon) {
          step = 'icon';
          onStage?.('Setting cover image…');
          const ic = await api.uploadIcon(model.id, await fileToPayload(icon));
          model = ic.model;
        }
        if (description && description.trim()) {
          step = 'details';
          onStage?.('Saving details…');
          const pm = await api.patchModel(model.id, { description: description.trim() });
          model = pm.model;
        }
      } catch (err) {
        // The model itself was created; surface what failed but keep it in the library.
        await get().hydrate();
        const what = step === 'index' ? 'the index file' : step === 'icon' ? 'the cover image' : 'the description';
        throw new Error(`Voice "${model.name}" was added, but ${what} was rejected: ${errText(err)}`);
      }
      onStage?.('Selecting voice…');
      await get().hydrate();
      try {
        const res = await api.selectModel(model.id);
        set((s) => ({
          selected: res.selected,
          settings: res.settings,
          status: res.status ?? s.status,
        }));
      } catch {
        /* selection is non-critical */
      }
      return model;
    },

    attachIndex: async (modelId, file) => {
      const name = get().models.find((m) => m.id === modelId)?.name ?? 'voice';
      try {
        await api.uploadIndex(modelId, await fileToPayload(file));
        await get().hydrate();
        get().toast('success', `Index attached to ${name}`);
        return true;
      } catch (err) {
        get().toast('error', errText(err));
        return false;
      }
    },

    attachIcon: async (modelId, file) => {
      try {
        await api.uploadIcon(modelId, await fileToPayload(file));
        await get().hydrate();
        return true;
      } catch (err) {
        get().toast('error', errText(err));
        return false;
      }
    },

    removeIndex: async (modelId) => {
      try {
        await api.removeIndex(modelId);
        await get().hydrate();
        get().toast('success', 'Index removed');
        return true;
      } catch (err) {
        get().toast('error', errText(err));
        return false;
      }
    },

    removeIcon: async (modelId) => {
      try {
        await api.removeIcon(modelId);
        await get().hydrate();
        return true;
      } catch (err) {
        get().toast('error', errText(err));
        return false;
      }
    },

    renameModel: async (modelId, name, description) => {
      try {
        const trimmed = name.trim();
        if (!trimmed) {
          get().toast('error', 'Voice name cannot be empty.');
          return false;
        }
        const patch: { name: string; description?: string } = { name: trimmed };
        if (description !== undefined) patch.description = description;
        const res = await api.patchModel(modelId, patch);
        set((s) => ({ models: s.models.map((m) => (m.id === modelId ? res.model : m)) }));
        get().toast('success', 'Voice updated');
        return true;
      } catch (err) {
        get().toast('error', errText(err));
        return false;
      }
    },

    deleteModel: async (modelId) => {
      const name = get().models.find((m) => m.id === modelId)?.name ?? 'Voice';
      try {
        await api.deleteModel(modelId);
        await get().hydrate();
        get().toast('success', `${name} removed`);
        return true;
      } catch (err) {
        get().toast('error', errText(err));
        return false;
      }
    },
  };
});
