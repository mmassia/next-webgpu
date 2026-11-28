import { useCallback, useEffect, useState } from 'react';
import {
  useOptionalWebGPUContext,
  useWebGPULifecycle,
} from './context';
import { probeWebGPUCapabilities } from './detect';
import type {
  ComputeDispatchOptions,
  UseComputeShaderOptions,
  UseComputeShaderResult,
  WebGPUCapabilities,
  WebGPUContextValue,
  WebGPUInitOptions,
} from './types';

/**
 * Accesses the active WebGPU adapter, device, capabilities, and status.
 *
 * - Inside `<WebGPUProvider>`: reuses the shared GPUDevice (recommended for multi-canvas apps).
 * - Outside `<WebGPUProvider>`: automatically manages a standalone SSR-safe device lifecycle.
 */
export function useWebGPU(options?: WebGPUInitOptions): WebGPUContextValue {
  const parentContext = useOptionalWebGPUContext();
  const standalone = useWebGPULifecycle(options, parentContext === null);
  return parentContext ?? standalone;
}

export interface UseWebGPUCapabilitiesResult {
  capabilities: WebGPUCapabilities | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

/**
 * Lightweight SSR-safe hook that probes WebGPU hardware capabilities without
 * allocating a `GPUDevice`. Ideal for feature detection, settings panels, or
 * conditional dynamic imports.
 */
export function useWebGPUCapabilities(
  options?: Pick<WebGPUInitOptions, 'powerPreference' | 'forceFallbackAdapter'>,
): UseWebGPUCapabilitiesResult {
  const parentContext = useOptionalWebGPUContext();
  const [capabilities, setCapabilities] = useState<WebGPUCapabilities | null>(
    parentContext?.capabilities ?? null,
  );
  const [loading, setLoading] = useState<boolean>(!parentContext?.capabilities);

  const powerPreference = options?.powerPreference;
  const forceFallbackAdapter = options?.forceFallbackAdapter;

  const refresh = useCallback(async () => {
    setLoading(true);
    const result = await probeWebGPUCapabilities({
      powerPreference,
      forceFallbackAdapter,
    });
    setCapabilities(result);
    setLoading(false);
  }, [powerPreference, forceFallbackAdapter]);

  useEffect(() => {
    if (parentContext?.capabilities) {
      setCapabilities(parentContext.capabilities);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    probeWebGPUCapabilities({ powerPreference, forceFallbackAdapter }).then((result) => {
      if (!cancelled) {
        setCapabilities(result);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [parentContext?.capabilities, powerPreference, forceFallbackAdapter]);

  return { capabilities, loading, refresh };
}

/**
 * Compiles a WGSL compute shader asynchronously and exposes ergonomic `dispatch()`
 * and `readBuffer()` helpers.
 */
export function useComputeShader(options: UseComputeShaderOptions): UseComputeShaderResult {
  const { code, entryPoint = 'main', label, device: explicitDevice } = options;
  const contextDevice = useOptionalWebGPUContext()?.device ?? null;
  const device = explicitDevice ?? contextDevice;

  const [pipeline, setPipeline] = useState<GPUComputePipeline | null>(null);
  const [shaderModule, setShaderModule] = useState<GPUShaderModule | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!device || !code) {
      setPipeline(null);
      setShaderModule(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setError(null);

    async function compile() {
      if (!device) return;
      try {
        const mod = device.createShaderModule({
          label: label ? `${label}:module` : 'next-webgpu:compute-module',
          code,
        });

        if (typeof mod.getCompilationInfo === 'function') {
          const info = await mod.getCompilationInfo();
          const errors = info.messages.filter((m) => m.type === 'error');
          if (errors.length > 0) {
            const summary = errors
              .map((e) => `Line ${e.lineNum}:${e.linePos} — ${e.message}`)
              .join('\n');
            throw new Error(`WGSL compilation error:\n${summary}`);
          }
        }

        const nextPipeline = await device.createComputePipelineAsync({
          label: label ? `${label}:pipeline` : 'next-webgpu:compute-pipeline',
          layout: 'auto',
          compute: {
            module: mod,
            entryPoint,
          },
        });

        if (!cancelled) {
          setShaderModule(mod);
          setPipeline(nextPipeline);
        }
      } catch (err) {
        if (!cancelled) {
          setPipeline(null);
          setShaderModule(null);
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }

    void compile();

    return () => {
      cancelled = true;
    };
  }, [device, code, entryPoint, label]);

  const dispatch = useCallback(
    ({ bindGroups, workgroups, encoder }: ComputeDispatchOptions) => {
      if (!device || !pipeline) {
        throw new Error('useComputeShader: cannot dispatch before device and pipeline are ready.');
      }

      const ownEncoder = !encoder;
      const cmd = encoder ?? device.createCommandEncoder({ label: label ?? 'compute-dispatch' });
      const pass = cmd.beginComputePass({ label: label ?? 'compute-pass' });
      pass.setPipeline(pipeline);

      bindGroups.forEach((group, index) => {
        if (group) {
          pass.setBindGroup(index, group);
        }
      });

      pass.dispatchWorkgroups(workgroups[0], workgroups[1], workgroups[2]);
      pass.end();

      if (ownEncoder) {
        device.queue.submit([cmd.finish()]);
      }
    },
    [device, pipeline, label],
  );

  const readBuffer = useCallback(
    async (source: GPUBuffer, byteLength?: number): Promise<Uint8Array> => {
      if (!device) {
        throw new Error('useComputeShader: cannot read buffer without an active GPUDevice.');
      }

      const size = byteLength ?? source.size;
      const staging = device.createBuffer({
        label: 'next-webgpu:readback-staging',
        size,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });

      try {
        const cmd = device.createCommandEncoder();
        cmd.copyBufferToBuffer(source, 0, staging, 0, size);
        device.queue.submit([cmd.finish()]);

        await staging.mapAsync(GPUMapMode.READ);
        const copy = new Uint8Array(staging.getMappedRange()).slice();
        staging.unmap();
        return copy;
      } finally {
        staging.destroy();
      }
    },
    [device],
  );

  return {
    pipeline,
    shaderModule,
    ready: Boolean(device && pipeline && !error),
    error,
    dispatch,
    readBuffer,
  };
}
