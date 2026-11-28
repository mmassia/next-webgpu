import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  buildCapabilitiesFromAdapter,
  getSyncUnsupportedReason,
} from './detect';
import type {
  WebGPUCapabilities,
  WebGPUContextValue,
  WebGPUInitOptions,
  WebGPUStatus,
  WebGPUUnsupportedReason,
} from './types';

export const WebGPUReactContext = createContext<WebGPUContextValue | null>(null);

interface InternalWebGPUState {
  status: WebGPUStatus;
  adapter: GPUAdapter | null;
  device: GPUDevice | null;
  preferredFormat: GPUTextureFormat | null;
  capabilities: WebGPUCapabilities | null;
  error: Error | null;
  unsupportedReason: WebGPUUnsupportedReason | null;
  recoveryCount: number;
}

const INITIAL_STATE: InternalWebGPUState = {
  status: 'idle',
  adapter: null,
  device: null,
  preferredFormat: null,
  capabilities: null,
  error: null,
  unsupportedReason: null,
  recoveryCount: 0,
};

/**
 * Internal reusable lifecycle hook powering both `<WebGPUProvider>` and standalone `useWebGPU()`.
 */
export function useWebGPULifecycle(
  options?: WebGPUInitOptions,
  enabled = true,
): WebGPUContextValue {
  const [state, setState] = useState<InternalWebGPUState>(INITIAL_STATE);

  const optionsRef = useRef<WebGPUInitOptions | undefined>(options);
  optionsRef.current = options;

  const activeDeviceRef = useRef<GPUDevice | null>(null);
  const cleanupErrorListenerRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(false);
  const attemptCounterRef = useRef(0);
  const recoveryCountRef = useRef(0);

  const teardownActiveDevice = useCallback(() => {
    cleanupErrorListenerRef.current?.();
    cleanupErrorListenerRef.current = null;
    const prev = activeDeviceRef.current;
    activeDeviceRef.current = null;
    if (prev && typeof prev.destroy === 'function') {
      try {
        prev.destroy();
      } catch {
        // Ignore errors when destroying an already-lost device.
      }
    }
  }, []);

  const initialize = useCallback(
    async (isRecovery = false) => {
      const attemptId = ++attemptCounterRef.current;
      teardownActiveDevice();

      const syncReason = getSyncUnsupportedReason();
      if (syncReason) {
        if (!mountedRef.current || attemptId !== attemptCounterRef.current) return;
        setState({
          status: 'unsupported',
          adapter: null,
          device: null,
          preferredFormat: null,
          capabilities: {
            supported: false,
            reason: syncReason,
            preferredFormat: null,
            adapterInfo: null,
            features: [],
            limits: null,
          },
          error: null,
          unsupportedReason: syncReason,
          recoveryCount: recoveryCountRef.current,
        });
        return;
      }

      setState((prev) => ({
        ...prev,
        status: 'initializing',
        error: null,
        unsupportedReason: null,
      }));

      try {
        const opts = optionsRef.current;
        const adapter = await navigator.gpu.requestAdapter({
          powerPreference: opts?.powerPreference,
          forceFallbackAdapter: opts?.forceFallbackAdapter,
        });

        if (!mountedRef.current || attemptId !== attemptCounterRef.current) return;

        if (!adapter) {
          setState({
            status: 'unsupported',
            adapter: null,
            device: null,
            preferredFormat: null,
            capabilities: {
              supported: false,
              reason: 'no-adapter',
              preferredFormat: null,
              adapterInfo: null,
              features: [],
              limits: null,
            },
            error: null,
            unsupportedReason: 'no-adapter',
            recoveryCount: recoveryCountRef.current,
          });
          return;
        }

        const deviceDescriptor: GPUDeviceDescriptor = {};
        if (opts?.requiredFeatures?.length) {
          deviceDescriptor.requiredFeatures = opts.requiredFeatures;
        }
        if (opts?.requiredLimits) {
          deviceDescriptor.requiredLimits = opts.requiredLimits;
        }

        const device = await adapter.requestDevice(deviceDescriptor);

        if (!mountedRef.current || attemptId !== attemptCounterRef.current) {
          device.destroy?.();
          return;
        }

        const preferredFormat =
          typeof navigator.gpu.getPreferredCanvasFormat === 'function'
            ? navigator.gpu.getPreferredCanvasFormat()
            : 'bgra8unorm';

        const capabilities = buildCapabilitiesFromAdapter(adapter, preferredFormat);

        activeDeviceRef.current = device;

        // Wire up uncapturederror listener
        if (typeof device.addEventListener === 'function') {
          const handleUncapturedError = (event: Event) => {
            optionsRef.current?.onUncapturedError?.(event as GPUUncapturedErrorEvent);
          };
          device.addEventListener('uncapturederror', handleUncapturedError);
          cleanupErrorListenerRef.current = () => {
            device.removeEventListener('uncapturederror', handleUncapturedError);
          };
        }

        // Wire up device.lost handler with automatic recovery
        if (device.lost && typeof device.lost.then === 'function') {
          device.lost.then((lostInfo) => {
            if (!mountedRef.current || attemptId !== attemptCounterRef.current) return;
            if (activeDeviceRef.current !== device) return;

            optionsRef.current?.onDeviceLost?.(lostInfo);

            // Explicit teardown via device.destroy() should not trigger recovery.
            if (lostInfo.reason === 'destroyed') return;

            const autoRecover = optionsRef.current?.autoRecover ?? true;
            const maxRecoveryAttempts = optionsRef.current?.maxRecoveryAttempts ?? 3;

            if (autoRecover && recoveryCountRef.current < maxRecoveryAttempts) {
              recoveryCountRef.current += 1;
              void initialize(true);
            } else {
              setState((prev) => ({
                ...prev,
                status: 'lost',
                device: null,
                error: new Error(lostInfo.message || 'WebGPU device was lost.'),
                recoveryCount: recoveryCountRef.current,
              }));
            }
          });
        }

        if (!isRecovery) {
          recoveryCountRef.current = 0;
        }

        setState({
          status: 'ready',
          adapter,
          device,
          preferredFormat,
          capabilities,
          error: null,
          unsupportedReason: null,
          recoveryCount: recoveryCountRef.current,
        });
      } catch (err) {
        if (!mountedRef.current || attemptId !== attemptCounterRef.current) return;
        const normalizedError =
          err instanceof Error ? err : new Error(String(err || 'Failed to initialize WebGPU'));

        setState({
          status: 'error',
          adapter: null,
          device: null,
          preferredFormat: null,
          capabilities: null,
          error: normalizedError,
          unsupportedReason: 'device-request-failed',
          recoveryCount: recoveryCountRef.current,
        });
      }
    },
    [teardownActiveDevice],
  );

  const reinitialize = useCallback(async () => {
    recoveryCountRef.current = 0;
    await initialize(false);
  }, [initialize]);

  useEffect(() => {
    if (!enabled) return;
    mountedRef.current = true;
    void initialize(false);

    return () => {
      mountedRef.current = false;
      attemptCounterRef.current += 1;
      teardownActiveDevice();
    };
  }, [
    enabled,
    initialize,
    teardownActiveDevice,
    options?.powerPreference,
    options?.forceFallbackAdapter,
  ]);

  return useMemo<WebGPUContextValue>(
    () => ({
      status: state.status,
      isSupported: state.status !== 'unsupported',
      isReady: state.status === 'ready' && state.device !== null && state.adapter !== null,
      adapter: state.adapter,
      device: state.device,
      preferredFormat: state.preferredFormat,
      capabilities: state.capabilities,
      error: state.error,
      unsupportedReason: state.unsupportedReason,
      recoveryCount: state.recoveryCount,
      reinitialize,
    }),
    [state, reinitialize],
  );
}

export interface WebGPUProviderProps extends WebGPUInitOptions {
  children: ReactNode;
}

/**
 * Shares a single `GPUAdapter` and `GPUDevice` across all descendant `<WebGPUCanvas />`
 * components and `useWebGPU()` / `useComputeShader()` hooks, including automatic
 * `device.lost` recovery.
 */
export function WebGPUProvider({ children, ...options }: WebGPUProviderProps) {
  const value = useWebGPULifecycle(options);
  return <WebGPUReactContext.Provider value={value}>{children}</WebGPUReactContext.Provider>;
}

/**
 * Returns the nearest `<WebGPUProvider>` context or `null` if none is mounted.
 */
export function useOptionalWebGPUContext(): WebGPUContextValue | null {
  return useContext(WebGPUReactContext);
}
