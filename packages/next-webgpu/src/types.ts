/// <reference types="@webgpu/types" />
import type { CSSProperties, CanvasHTMLAttributes, ReactNode } from 'react';

export type WebGPUStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'unsupported'
  | 'lost'
  | 'error';

export type WebGPUUnsupportedReason =
  | 'ssr'
  | 'insecure-context'
  | 'no-navigator-gpu'
  | 'no-adapter'
  | 'device-request-failed'
  | 'unknown';

export interface WebGPUAdapterSummary {
  vendor: string;
  architecture: string;
  device: string;
  description: string;
  isFallbackAdapter: boolean;
}

export interface WebGPUCapabilities {
  supported: boolean;
  reason?: WebGPUUnsupportedReason;
  preferredFormat: GPUTextureFormat | null;
  adapterInfo: WebGPUAdapterSummary | null;
  features: string[];
  limits: Record<string, number> | null;
}

export interface WebGPUInitOptions {
  /** Adapter power preference (`'high-performance'` or `'low-power'`). */
  powerPreference?: GPUPowerPreference;
  /** Request a software fallback adapter if available. */
  forceFallbackAdapter?: boolean;
  /** Optional GPU features to request on the device. */
  requiredFeatures?: GPUFeatureName[];
  /** Optional GPU limits to request on the device. */
  requiredLimits?: Record<string, number>;
  /** Automatically re-acquire the device when `device.lost` fires (default: `true`). */
  autoRecover?: boolean;
  /** Maximum automatic recovery attempts before entering `'lost'` state (default: `3`). */
  maxRecoveryAttempts?: number;
  /** Called when the active GPUDevice is lost. */
  onDeviceLost?: (info: GPUDeviceLostInfo) => void;
  /** Called when the GPUDevice emits an `uncapturederror` event. */
  onUncapturedError?: (event: GPUUncapturedErrorEvent) => void;
}

export interface WebGPUContextValue {
  status: WebGPUStatus;
  isSupported: boolean;
  isReady: boolean;
  adapter: GPUAdapter | null;
  device: GPUDevice | null;
  preferredFormat: GPUTextureFormat | null;
  capabilities: WebGPUCapabilities | null;
  error: Error | null;
  unsupportedReason: WebGPUUnsupportedReason | null;
  recoveryCount: number;
  reinitialize: () => Promise<void>;
}

export interface WebGPUFrameStats {
  fps: number;
  frameTimeMs: number;
  frameCount: number;
  width: number;
  height: number;
  dpr: number;
}

export interface WebGPUInitState {
  device: GPUDevice;
  adapter: GPUAdapter;
  context: GPUCanvasContext;
  canvas: HTMLCanvasElement;
  format: GPUTextureFormat;
  width: number;
  height: number;
  dpr: number;
}

export interface WebGPURenderState<TState = unknown> extends WebGPUInitState {
  /** Elapsed time in seconds since the canvas started rendering. */
  time: number;
  /** Frame delta time in seconds. */
  deltaTime: number;
  /** Monotonically increasing frame counter. */
  frame: number;
  /** User state returned from `onInit`. */
  state: TState;
}

export interface WebGPUResizeInfo<TState = unknown> {
  width: number;
  height: number;
  dpr: number;
  context: GPUCanvasContext;
  device: GPUDevice;
  state: TState;
}

export interface WebGPUCanvasFallbackInfo {
  status: 'unsupported' | 'error' | 'lost';
  reason: WebGPUUnsupportedReason | null;
  error: Error | null;
  retry: () => void;
}

export interface WebGPUCanvasProps<TState = unknown>
  extends Omit<CanvasHTMLAttributes<HTMLCanvasElement>, 'children'> {
  /** Called once per device lifecycle to create pipelines, buffers, and bind groups. */
  onInit?: (ctx: WebGPUInitState) => TState | Promise<TState>;
  /** Called on every animation frame while active. */
  onFrame?: (ctx: WebGPURenderState<TState>) => void;
  /** Called whenever the canvas backing store dimensions change. */
  onResize?: (info: WebGPUResizeInfo<TState>) => void;
  /** Called before re-initialization or unmount to release GPU resources. */
  onCleanup?: (state: TState) => void;
  /** Periodic rolling frame-rate & resolution telemetry callback. */
  onStats?: (stats: WebGPUFrameStats) => void;
  /** Interval in ms between `onStats` callbacks (default: `500`). */
  statsIntervalMs?: number;
  /** Canvas alpha compositing mode (default: `'premultiplied'`). */
  alphaMode?: GPUCanvasAlphaMode;
  /** Maximum devicePixelRatio multiplier to clamp VRAM usage (default: `2`). */
  maxDpr?: number;
  /** Pause the render loop without destroying GPU resources. */
  paused?: boolean;
  /** Pause automatically when `document.hidden` is true (default: `true`). */
  pauseWhenHidden?: boolean;
  /** Optional device initialization options (used when outside `<WebGPUProvider>`). */
  initOptions?: WebGPUInitOptions;
  /** Fallback UI rendered when WebGPU is unsupported, lost, or errors. */
  fallback?: ReactNode | ((info: WebGPUCanvasFallbackInfo) => ReactNode);
  /** Placeholder UI rendered during SSR and while the GPU device initializes. */
  loading?: ReactNode;
  /** Optional container wrapper className. */
  containerClassName?: string;
  /** Optional container wrapper style. */
  containerStyle?: CSSProperties;
}

export interface UseComputeShaderOptions {
  /** WGSL compute shader source code. */
  code: string;
  /** Entry point function name (default: `'main'`). */
  entryPoint?: string;
  /** Optional debug label for shader module and pipeline. */
  label?: string;
  /** Optional explicit GPUDevice; defaults to active `useWebGPU()` device. */
  device?: GPUDevice | null;
}

export interface ComputeDispatchOptions {
  /** Bind groups to attach in slot order (`0`, `1`, ...). */
  bindGroups: Array<GPUBindGroup | null>;
  /** Workgroup counts `[x, y?, z?]`. */
  workgroups: [number, number?, number?];
  /** Optional existing command encoder; if omitted, a new encoder is created & submitted. */
  encoder?: GPUCommandEncoder;
}

export interface UseComputeShaderResult {
  pipeline: GPUComputePipeline | null;
  shaderModule: GPUShaderModule | null;
  ready: boolean;
  error: Error | null;
  dispatch: (options: ComputeDispatchOptions) => void;
  readBuffer: (source: GPUBuffer, byteLength?: number) => Promise<Uint8Array>;
}
