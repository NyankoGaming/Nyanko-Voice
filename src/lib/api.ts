import type {
  ApiResponse,
  AppInfo,
  AudioDevice,
  EngineInfo,
  EngineState,
  EngineStatus,
  LogsResponse,
  Model,
  ModelSettings,
  RequestOptions,
  Route,
  SampleModel,
  Settings,
  SharedModelsResponse,
} from '../types';

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'error', status = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function call<T>(method: string, path: string, options?: RequestOptions): Promise<T> {
  const res = (await window.nyanko.request({ method, path, options })) as ApiResponse<T>;
  if (!res.ok) {
    const code = res.error?.code ?? 'error';
    const message = (res.error?.message || '').trim() || `Request failed (HTTP ${res.status}).`;
    throw new ApiError(message, code, res.status);
  }
  return res.data as T;
}

export interface ModelsResponse {
  models: Model[];
  selected: string | null;
}

export interface SettingsPatchResponse {
  settings: Settings;
  applied: Record<string, string>;
  rebuild: boolean;
  status: EngineStatus;
}

export interface SelectResponse {
  selected: string;
  settings: Settings;
  status: EngineStatus;
}

export interface RouteResponse {
  route: Route;
  status: EngineStatus;
}

export interface ModelResponse {
  model: Model;
}

export interface DeleteModelResponse {
  deleted: boolean;
  status: EngineStatus;
}

export interface DevicesResponse {
  sample_rate: number;
  devices: AudioDevice[];
}

export interface StatusResponse {
  status: EngineStatus;
}

function statusFromResponse(data: unknown): EngineStatus | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as { status?: EngineStatus; state?: string };
  if (obj.status && typeof obj.status === 'object') return obj.status;
  if (typeof obj.state === 'string') return data as EngineStatus;
  return null;
}

export const api = {
  // ---- read ----
  info: () => call<EngineInfo>('GET', '/api/v1/info'),
  settings: () => call<{ settings: Settings }>('GET', '/api/v1/settings'),
  models: () => call<ModelsResponse>('GET', '/api/v1/models'),
  route: () => call<{ route: Route }>('GET', '/api/v1/route'),
  devices: () => call<DevicesResponse>('GET', '/api/v1/audio/devices'),
  status: () => call<EngineStatus>('GET', '/api/v1/status'),
  sharedModels: () => call<SharedModelsResponse>('GET', '/api/v1/shared-models'),
  logs: (lines = 250) => call<LogsResponse>('GET', `/api/v1/logs?lines=${lines}`),

  // ---- models ----
  uploadModel: (name: string, payload: { filePath?: string; buffer?: Uint8Array }) =>
    call<ModelResponse>('POST', `/api/v1/models/upload?name=${encodeURIComponent(name)}`, {
      ...payload,
      contentType: 'application/octet-stream',
    }),
  uploadIndex: (id: string, payload: { filePath?: string; buffer?: Uint8Array }) =>
    call<ModelResponse>('PUT', `/api/v1/models/${encodeURIComponent(id)}/index`, {
      ...payload,
      contentType: 'application/octet-stream',
    }),
  uploadIcon: (id: string, payload: { filePath?: string; buffer?: Uint8Array }) =>
    call<ModelResponse>('PUT', `/api/v1/models/${encodeURIComponent(id)}/icon`, {
      ...payload,
      contentType: 'application/octet-stream',
    }),
  removeIndex: (id: string) => call<ModelResponse>('DELETE', `/api/v1/models/${encodeURIComponent(id)}/index`),
  removeIcon: (id: string) => call<ModelResponse>('DELETE', `/api/v1/models/${encodeURIComponent(id)}/icon`),
  patchModel: (id: string, patch: { name?: string; description?: string }) =>
    call<ModelResponse>('PATCH', `/api/v1/models/${encodeURIComponent(id)}`, { body: patch }),
  deleteModel: (id: string) => call<DeleteModelResponse>('DELETE', `/api/v1/models/${encodeURIComponent(id)}`),
  selectModel: (id: string) =>
    call<SelectResponse>('POST', `/api/v1/models/${encodeURIComponent(id)}/select`),
  moveModel: (id: string, before: string | null) =>
    call<ModelsResponse>('POST', `/api/v1/models/${encodeURIComponent(id)}/move`, { body: { before } }),

  // ---- settings ----
  patchSettings: (patch: Partial<ModelSettings> | Record<string, unknown>) =>
    call<SettingsPatchResponse>('PATCH', '/api/v1/settings', { body: patch }),

  // ---- routing & transport ----
  setRoute: (patch: Partial<Route>) =>
    call<RouteResponse>('PUT', '/api/v1/route', { body: patch, timeoutMs: 60000 }),

  start: async (): Promise<EngineStatus | null> => {
    const data = await call<unknown>('POST', '/api/v1/start', { timeoutMs: 90000 });
    return statusFromResponse(data);
  },
  stop: async (): Promise<EngineStatus | null> => {
    const data = await call<unknown>('POST', '/api/v1/stop', { timeoutMs: 60000 });
    return statusFromResponse(data);
  },

  // ---- samples ----
  samples: () => call<{ samples: SampleModel[] }>('GET', '/api/v1/samples'),
  downloadSample: (id: string) => call<unknown>('POST', `/api/v1/samples/${encodeURIComponent(id)}/download`),

  // ---- shared models ----
  downloadSharedModels: () => call<SharedModelsResponse>('POST', '/api/v1/shared-models/download'),

  // ---- icons ----
  icon: (id: string, rev: number) =>
    call<{ base64: string; contentType: string }>(
      'GET',
      `/api/v1/models/${encodeURIComponent(id)}/icon?rev=${rev}`,
      { responseType: 'base64' },
    ),
};

const iconCache = new Map<string, string>();

export async function getIconDataUrl(model: Model): Promise<string | null> {
  if (!model.has_icon) return null;
  const key = `${model.id}:${model.icon_rev}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const res = await api.icon(model.id, model.icon_rev);
  const url = `data:${res.contentType};base64,${res.base64}`;
  if (iconCache.size > 60) iconCache.clear();
  iconCache.set(key, url);
  return url;
}

/** Convert a browser File into something the main process can stream to the engine. */
export async function fileToPayload(file: File): Promise<{ filePath?: string; buffer?: Uint8Array }> {
  let filePath = '';
  try {
    filePath = window.nyanko.getPathForFile(file);
  } catch {
    filePath = '';
  }
  if (filePath) return { filePath };
  const buffer = new Uint8Array(await file.arrayBuffer());
  return { buffer };
}

// ---- main-process helpers ----

export const host = {
  engineState: (): Promise<EngineState> => window.nyanko.engineState(),
  restartEngine: (): Promise<EngineState> => window.nyanko.restartEngine(),
  appInfo: (): Promise<AppInfo> => window.nyanko.appInfo(),
  openExternal: (url: string): Promise<boolean> => window.nyanko.openExternal(url),
  openDataDir: (): Promise<string | null> => window.nyanko.openDataDir(),
  openEngineLog: (): Promise<string | null> => window.nyanko.openEngineLog(),
};

export const LINKS = {
  vcClient: 'https://github.com/w-okada/voice-changer',
  vbCable: 'https://vb-audio.com/Cable/',
  rvc: 'https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI',
};
