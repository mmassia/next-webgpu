import { describe, expect, it } from 'vitest';
import {
  formatUnsupportedReason,
  getSyncUnsupportedReason,
  isWebGPUAvailable,
  probeWebGPUCapabilities,
} from '../src/detect';
import { installMockWebGPU } from './mock-webgpu';

describe('detect', () => {
  it('reports no-navigator-gpu when WebGPU is absent in a secure context', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    delete (navigator as unknown as Record<string, unknown>).gpu;

    expect(isWebGPUAvailable()).toBe(false);
    expect(getSyncUnsupportedReason()).toBe('no-navigator-gpu');

    const caps = await probeWebGPUCapabilities();
    expect(caps.supported).toBe(false);
    expect(caps.reason).toBe('no-navigator-gpu');
    expect(caps.adapterInfo).toBeNull();
  });

  it('reports insecure-context when running over plain HTTP', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: false,
    });
    expect(getSyncUnsupportedReason()).toBe('insecure-context');
    expect(formatUnsupportedReason('insecure-context')).toContain('HTTPS');
  });

  it('extracts capabilities, limits, and features from an active GPUAdapter', async () => {
    const mock = installMockWebGPU();
    try {
      expect(isWebGPUAvailable()).toBe(true);
      const caps = await probeWebGPUCapabilities();
      expect(caps.supported).toBe(true);
      expect(caps.preferredFormat).toBe('bgra8unorm');
      expect(caps.adapterInfo?.vendor).toBe('apple');
      expect(caps.adapterInfo?.device).toBe('Apple M3 Pro');
      expect(caps.features).toEqual(['float32-filterable', 'timestamp-query']);
      expect(caps.limits?.maxTextureDimension2D).toBe(16384);
    } finally {
      mock.restore();
    }
  });

  it('reports no-adapter cleanly when requestAdapter resolves to null', async () => {
    const mock = installMockWebGPU({ adapterNull: true });
    try {
      const caps = await probeWebGPUCapabilities();
      expect(caps.supported).toBe(false);
      expect(caps.reason).toBe('no-adapter');
    } finally {
      mock.restore();
    }
  });
});
