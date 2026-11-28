import type {
  WebGPUAdapterSummary,
  WebGPUCapabilities,
  WebGPUInitOptions,
  WebGPUUnsupportedReason,
} from './types';

const INSPECTED_LIMIT_KEYS = [
  'maxTextureDimension1D',
  'maxTextureDimension2D',
  'maxTextureDimension3D',
  'maxTextureArrayLayers',
  'maxBindGroups',
  'maxBufferSize',
  'maxUniformBufferBindingSize',
  'maxStorageBufferBindingSize',
  'maxVertexBuffers',
  'maxVertexAttributes',
  'maxComputeWorkgroupStorageSize',
  'maxComputeInvocationsPerWorkgroup',
  'maxComputeWorkgroupSizeX',
  'maxComputeWorkgroupSizeY',
  'maxComputeWorkgroupSizeZ',
  'maxComputeWorkgroupsPerDimension',
] as const;

/**
 * Returns `true` when executing in an SSR / Node.js / Edge environment
 * where browser globals (`window`, `navigator`) are unavailable.
 */
export function isServer(): boolean {
  return typeof window === 'undefined' || typeof navigator === 'undefined';
}

/**
 * SSR-safe synchronous check for whether `navigator.gpu` is exposed.
 */
export function isWebGPUAvailable(): boolean {
  if (isServer()) return false;
  return 'gpu' in navigator && Boolean(navigator.gpu);
}

/**
 * Diagnoses why WebGPU cannot be initialized synchronously (SSR, HTTP context,
 * or browser without WebGPU support). Returns `null` if `navigator.gpu` exists.
 */
export function getSyncUnsupportedReason(): WebGPUUnsupportedReason | null {
  if (isServer()) return 'ssr';
  if (typeof window.isSecureContext === 'boolean' && !window.isSecureContext) {
    return 'insecure-context';
  }
  if (!('gpu' in navigator) || !navigator.gpu) {
    return 'no-navigator-gpu';
  }
  return null;
}

/**
 * Extracts a normalized, JSON-serializable summary of a `GPUAdapter`'s info.
 */
export function extractAdapterInfo(adapter: GPUAdapter): WebGPUAdapterSummary {
  const info = (adapter as GPUAdapter & { info?: GPUAdapterInfo }).info;
  const isFallbackAdapter =
    (adapter as GPUAdapter & { isFallbackAdapter?: boolean }).isFallbackAdapter ?? false;

  return {
    vendor: info?.vendor || 'unknown',
    architecture: info?.architecture || 'unknown',
    device: info?.device || 'unknown',
    description: info?.description || 'WebGPU Adapter',
    isFallbackAdapter,
  };
}

/**
 * Extracts key numeric `GPUSupportedLimits` values into a plain object for display or logging.
 */
export function extractLimits(limits: GPUSupportedLimits): Record<string, number> {
  const result: Record<string, number> = {};
  const record = limits as unknown as Record<string, unknown>;
  for (const key of INSPECTED_LIMIT_KEYS) {
    const value = record[key];
    if (typeof value === 'number') {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Extracts feature names from `GPUSupportedFeatures` into a sorted string array.
 */
export function extractFeatures(features: GPUSupportedFeatures): string[] {
  return Array.from(features).sort();
}

/**
 * Builds a `WebGPUCapabilities` snapshot from an already-acquired `GPUAdapter`.
 */
export function buildCapabilitiesFromAdapter(
  adapter: GPUAdapter,
  preferredFormat: GPUTextureFormat | null,
): WebGPUCapabilities {
  return {
    supported: true,
    preferredFormat,
    adapterInfo: extractAdapterInfo(adapter),
    features: extractFeatures(adapter.features),
    limits: extractLimits(adapter.limits),
  };
}

/**
 * SSR-safe async probe that inspects WebGPU support, adapter hardware info,
 * preferred canvas format, supported features, and device limits without throwing.
 */
export async function probeWebGPUCapabilities(
  options?: Pick<WebGPUInitOptions, 'powerPreference' | 'forceFallbackAdapter'>,
): Promise<WebGPUCapabilities> {
  const syncReason = getSyncUnsupportedReason();
  if (syncReason) {
    return {
      supported: false,
      reason: syncReason,
      preferredFormat: null,
      adapterInfo: null,
      features: [],
      limits: null,
    };
  }

  try {
    const adapter = await navigator.gpu.requestAdapter({
      powerPreference: options?.powerPreference,
      forceFallbackAdapter: options?.forceFallbackAdapter,
    });

    if (!adapter) {
      return {
        supported: false,
        reason: 'no-adapter',
        preferredFormat: null,
        adapterInfo: null,
        features: [],
        limits: null,
      };
    }

    const preferredFormat =
      typeof navigator.gpu.getPreferredCanvasFormat === 'function'
        ? navigator.gpu.getPreferredCanvasFormat()
        : null;

    return buildCapabilitiesFromAdapter(adapter, preferredFormat);
  } catch {
    return {
      supported: false,
      reason: 'unknown',
      preferredFormat: null,
      adapterInfo: null,
      features: [],
      limits: null,
    };
  }
}

/**
 * Returns a concise human-readable message explaining an unsupported reason.
 */
export function formatUnsupportedReason(reason: WebGPUUnsupportedReason | null): string {
  switch (reason) {
    case 'ssr':
      return 'WebGPU is only available in the browser after hydration.';
    case 'insecure-context':
      return 'WebGPU requires a secure context (HTTPS or localhost).';
    case 'no-navigator-gpu':
      return 'This browser does not expose WebGPU (navigator.gpu is unavailable). Try Chrome, Edge, Arc, or Safari 18+.';
    case 'no-adapter':
      return 'No compatible GPU adapter was found on this device.';
    case 'device-request-failed':
      return 'A GPU adapter was found, but requesting a logical GPUDevice failed.';
    default:
      return 'WebGPU is unavailable in this environment.';
  }
}
