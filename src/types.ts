export interface BackendInfo {
  name: string;
  available: boolean;
  packaged: boolean;
  reason: string;
}

export interface SharedFile {
  state: 'missing' | 'downloading' | 'verifying' | 'ready' | 'error';
  bytes: number;
  total: number;
  error: string | null;
}

export interface EmbedderFile extends SharedFile {
  name: string;
}

export interface SharedModelsInfo {
  status: {
    hubert: SharedFile;
    rmvpe: SharedFile;
    embedders: EmbedderFile[];
  };
  auto_download: boolean;
  paths: string[];
  repository: string;
  revision: string;
  license: string;
}

export interface ModelSettings {
  pitch_shift: number;
  index_ratio: number;
  chunk_sec: number;
  context_sec: number;
  speaker_id: number;
  protect: number;
}

export interface GlobalSettings {
  backend: string;
  precision: string;
  f0_mode: string;
  threads: number;
  cpu_affinity: number[];
  gpu_device: number | null;
  crossfade_sec: number;
  sola_sec: number;
  input_gain_db: number;
  output_gain_db: number;
  monitor_gain_db: number;
  max_backlog_sec: number;
  passthrough: boolean;
  prevent_sleep: boolean;
  gpu_cache_max_gb: number;
}

export interface EngineInfo {
  name: string;
  version: string;
  api: string;
  os: string;
  arch: string;
  default_backend: string;
  recommended_backend: string;
  priority?: { process: string; process_mode: string; conversion_thread: string };
  backends: BackendInfo[];
  device_rate: number;
  shared_models: { hubert: boolean; rmvpe: boolean };
  shared_model_files?: SharedModelsInfo;
  max_upload_bytes: number;
  max_index_bytes: number;
  max_icon_bytes: number;
  path_import: boolean;
  capabilities: { index: boolean; protect: boolean; icon: boolean; exclusive_mode: boolean };
  defaults: { model: ModelSettings; global: GlobalSettings };
}

export interface Model {
  id: string;
  name: string;
  description: string;
  sample_rate: number;
  has_f0: boolean;
  n_speakers: number;
  embedder: string;
  vocoder: string;
  file_bytes: number;
  created_unix: number;
  has_index: boolean;
  index_bytes: number;
  index_vectors: number;
  index_lists: number;
  index_memory_bytes: number;
  index_rev: number;
  has_icon: boolean;
  icon_type: string | null;
  icon_rev: number;
  settings: ModelSettings;
  sample?: string | null;
  credit?: string | null;
  terms_url?: string | null;
}

export interface Settings {
  model_id: string | null;
  model: ModelSettings | null;
  global: GlobalSettings;
}

export interface Route {
  input: 'mic' | 'ws';
  output: 'speaker' | 'ws';
  input_device: string | null;
  output_device: string | null;
  monitor_device: string | null;
  input_exclusive: boolean;
  output_exclusive: boolean;
}

export interface AudioDevice {
  id: string;
  name: string;
  input: string | null;
  output: string | null;
  default_input: boolean;
  default_output: boolean;
  mode: string;
  device: string | null;
}

export interface DeviceError {
  kind: string;
  direction: string;
  device: string;
  message: string;
  suggest: string | null;
  exclusive: boolean;
}

export interface Perf {
  blocks: number;
  deadline_misses: number;
  device_in_delay_ms: number;
  device_out_delay_ms: number;
  device_in_overruns: number;
  device_out_underruns: number;
  index_ms_last: number;
  input_dropped_ms: number;
  input_queue_ms: number;
  output_queue_ms: number;
  monitor_ms_last: number;
  monitor_overruns: number;
  monitor_underruns: number;
  proc_ms_last: number;
  proc_ms_max: number;
  proc_ms_p50: number;
  proc_ms_p99: number;
  resample_ms_last: number;
}

export interface EngineInstance {
  model: string;
  backend: string;
  description: string;
  sample_rate: number;
  in_sample_rate: number;
  out_sample_rate: number;
  has_f0: boolean;
  n_speakers: number;
  build_ms: number;
  latency_sec: number;
  resample_delay_sec: number;
  chunk_sec: number;
  index: {
    vectors: number;
    lists: number;
    memory_bytes: number;
    load_ms: number;
    queries_per_block: number;
  } | null;
}

export interface BuildInfo {
  started_unix_ms: number;
  expected_ms: number;
  stage: string;
  reason: string | null;
  measured: boolean;
}

export interface EngineStatus {
  state: 'stopped' | 'loading' | 'running' | 'error';
  revision: number;
  model: string | null;
  engine: EngineInstance | null;
  route: Route;
  input_device: string | null;
  output_device: string | null;
  monitor_device: string | null;
  perf: Perf;
  input_level_db: number;
  output_level_db: number;
  last_error: string | null;
  device_error?: DeviceError | null;
  monitor_error?: DeviceError | null;
  monitor_warning?: string | null;
  models_rev: number;
  data_epoch: number;
  build?: BuildInfo | null;
  shared_models?: {
    hubert: SharedFile;
    rmvpe: SharedFile;
    embedders: EmbedderFile[];
  };
  process_priority?: string;
  sleep_inhibited?: boolean;
  ws?: unknown;
  samples?: unknown[];
}

export interface SharedModelsResponse {
  shared_models: SharedModelsInfo;
}

export interface LogLine {
  seq: number;
  level: string;
  text: string;
}

export interface LogsResponse {
  lines: LogLine[];
  last_seq: number;
  level: string;
  dir: string;
  file: string;
}

export interface SampleProgress {
  id: string;
  state: string;
  bytes: number;
  total: number;
  file: string | null;
  error: string | null;
}

export interface SampleModel {
  id: string;
  name: string;
  credit: string;
  terms_url: string | null;
  sample_rate: number;
  has_f0: boolean;
  has_index: boolean;
  icon_url: string | null;
  bytes: number;
  state: 'available' | 'queued' | 'downloading' | 'installing' | 'installed' | 'error';
  progress: SampleProgress | null;
  model_id: string | null;
}

export interface AppInfo {
  appVersion: string;
  userData: string;
  engineDir: string;
  dataDir: string;
  engineLogPath: string;
  /** True when data lives in the NyankoData folder next to the portable app instead of %APPDATA%. */
  portable: boolean;
}

export interface EngineState {
  phase: 'starting' | 'ready' | 'restarting' | 'failed' | 'stopped';
  error: string | null;
  port: number | null;
  pid: number | null;
  version: string | null;
  logs: string[];
}

export interface ApiErrorInfo {
  code: string;
  message: string;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: ApiErrorInfo;
}

export interface RequestOptions {
  body?: unknown;
  filePath?: string;
  buffer?: Uint8Array;
  contentType?: string;
  responseType?: 'base64';
  timeoutMs?: number;
}

export interface NyankoBridge {
  engineState: () => Promise<EngineState>;
  restartEngine: () => Promise<EngineState>;
  request: (req: { method: string; path: string; options?: RequestOptions }) => Promise<ApiResponse>;
  appInfo: () => Promise<AppInfo>;
  openExternal: (url: string) => Promise<boolean>;
  openDataDir: () => Promise<string | null>;
  openEngineLog: () => Promise<string | null>;
  onEngineState: (cb: (state: EngineState) => void) => () => void;
  onStatus: (cb: (status: EngineStatus) => void) => () => void;
  getPathForFile: (file: File) => string;
}

declare global {
  interface Window {
    nyanko: NyankoBridge;
  }
}
