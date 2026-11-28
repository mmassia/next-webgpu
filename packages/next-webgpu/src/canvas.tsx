import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useWebGPU } from './hooks';
import { formatUnsupportedReason } from './detect';
import type {
  WebGPUCanvasFallbackInfo,
  WebGPUCanvasProps,
} from './types';

function renderFallbackNode(
  fallback: WebGPUCanvasProps['fallback'],
  info: WebGPUCanvasFallbackInfo,
): ReactNode {
  if (typeof fallback === 'function') {
    return fallback(info);
  }
  if (fallback !== undefined) {
    return fallback;
  }
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.5rem',
        width: '100%',
        height: '100%',
        minHeight: '160px',
        padding: '1.5rem',
        textAlign: 'center',
        borderRadius: '0.75rem',
        background: 'rgba(15, 23, 42, 0.85)',
        color: '#e2e8f0',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <strong style={{ fontSize: '0.95rem' }}>WebGPU Unavailable</strong>
      <span style={{ fontSize: '0.85rem', opacity: 0.8, maxWidth: '34ch' }}>
        {info.error?.message || formatUnsupportedReason(info.reason)}
      </span>
    </div>
  );
}

/**
 * SSR-safe, DPR-aware, auto-resizing WebGPU canvas component for Next.js App Router.
 *
 * Handles:
 * - Zero SSR crashes (defers all GPU work until client hydration)
 * - `ResizeObserver` sizing with clamped `devicePixelRatio`
 * - Automatic `device.lost` recovery (via `<WebGPUProvider>` or standalone `useWebGPU()`)
 * - Tab visibility throttling (`pauseWhenHidden`)
 * - Graceful fallback UI and rolling FPS/frame-time telemetry
 */
export function WebGPUCanvas<TState = unknown>({
  onInit,
  onFrame,
  onResize,
  onCleanup,
  onStats,
  statsIntervalMs = 500,
  alphaMode = 'premultiplied',
  maxDpr = 2,
  paused = false,
  pauseWhenHidden = true,
  initOptions,
  fallback,
  loading = null,
  containerClassName,
  containerStyle,
  className,
  style,
  ...canvasProps
}: WebGPUCanvasProps<TState>) {
  const gpu = useWebGPU(initOptions);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  // Keep latest callbacks in refs so render loops never restart unnecessarily.
  const callbacksRef = useRef({ onInit, onFrame, onResize, onCleanup, onStats });
  callbacksRef.current = { onInit, onFrame, onResize, onCleanup, onStats };

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const pauseWhenHiddenRef = useRef(pauseWhenHidden);
  pauseWhenHiddenRef.current = pauseWhenHidden;

  useEffect(() => {
    if (!gpu.isReady || !gpu.device || !gpu.adapter) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const device = gpu.device;
    const adapter = gpu.adapter;
    const format = gpu.preferredFormat ?? 'bgra8unorm';
    const context = canvas.getContext('webgpu') as GPUCanvasContext | null;

    if (!context) {
      setRuntimeError(new Error('Failed to acquire WebGPU canvas context.'));
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let initialized = false;
    let userState: TState = undefined as TState;
    let currentWidth = 1;
    let currentHeight = 1;
    let currentDpr = 1;

    setRuntimeError(null);

    const configureCanvasSize = (notifyResize: boolean) => {
      const dpr = Math.min(window.devicePixelRatio || 1, Math.max(1, maxDpr));
      const rect = canvas.getBoundingClientRect();
      const maxDim = device.limits?.maxTextureDimension2D ?? 8192;
      const cssWidth = rect.width || canvas.clientWidth || 300;
      const cssHeight = rect.height || canvas.clientHeight || 150;

      const nextWidth = Math.max(1, Math.min(maxDim, Math.round(cssWidth * dpr)));
      const nextHeight = Math.max(1, Math.min(maxDim, Math.round(cssHeight * dpr)));

      const changed =
        nextWidth !== currentWidth ||
        nextHeight !== currentHeight ||
        dpr !== currentDpr ||
        canvas.width !== nextWidth ||
        canvas.height !== nextHeight;

      if (!changed && notifyResize) return;

      currentWidth = nextWidth;
      currentHeight = nextHeight;
      currentDpr = dpr;
      canvas.width = nextWidth;
      canvas.height = nextHeight;

      context.configure({
        device,
        format,
        alphaMode,
      });

      if (notifyResize && initialized) {
        callbacksRef.current.onResize?.({
          width: currentWidth,
          height: currentHeight,
          dpr: currentDpr,
          context,
          device,
          state: userState,
        });
      }
    };

    configureCanvasSize(false);

    // Observe canvas layout changes
    let resizeObserver: ResizeObserver | null = null;
    const handleWindowResize = () => configureCanvasSize(true);

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (!cancelled) configureCanvasSize(true);
      });
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', handleWindowResize);
    }

    // Track tab visibility
    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;
    const handleVisibilityChange = () => {
      isTabHidden = document.hidden;
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    const startLoop = () => {
      let startTime = performance.now();
      let lastTime = startTime;
      let frame = 0;

      // Rolling stats window
      let statsWindowStart = startTime;
      let statsFrames = 0;

      const tick = (now: number) => {
        if (cancelled) return;
        rafId = window.requestAnimationFrame(tick);

        if (pausedRef.current || (pauseWhenHiddenRef.current && isTabHidden)) {
          lastTime = now;
          statsWindowStart = now;
          statsFrames = 0;
          return;
        }

        const deltaTime = Math.max(0, (now - lastTime) / 1000);
        const elapsed = (now - startTime) / 1000;
        lastTime = now;
        frame += 1;
        statsFrames += 1;

        try {
          callbacksRef.current.onFrame?.({
            device,
            adapter,
            context,
            canvas,
            format,
            width: currentWidth,
            height: currentHeight,
            dpr: currentDpr,
            time: elapsed,
            deltaTime,
            frame,
            state: userState,
          });
        } catch (err) {
          cancelled = true;
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
          return;
        }

        const statsElapsed = now - statsWindowStart;
        if (callbacksRef.current.onStats && statsElapsed >= statsIntervalMs && statsFrames > 0) {
          const fps = (statsFrames * 1000) / statsElapsed;
          const frameTimeMs = statsElapsed / statsFrames;
          callbacksRef.current.onStats({
            fps: Math.round(fps),
            frameTimeMs: Number(frameTimeMs.toFixed(2)),
            frameCount: frame,
            width: currentWidth,
            height: currentHeight,
            dpr: currentDpr,
          });
          statsWindowStart = now;
          statsFrames = 0;
        }
      };

      rafId = window.requestAnimationFrame(tick);
    };

    async function bootstrap() {
      try {
        if (callbacksRef.current.onInit) {
          userState = await callbacksRef.current.onInit({
            device,
            adapter,
            context: context!,
            canvas: canvas!,
            format,
            width: currentWidth,
            height: currentHeight,
            dpr: currentDpr,
          });
        }
        if (cancelled) {
          if (userState !== undefined) {
            callbacksRef.current.onCleanup?.(userState);
          }
          return;
        }
        initialized = true;
        startLoop();
      } catch (err) {
        if (!cancelled) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }

    void bootstrap();

    return () => {
      cancelled = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (initialized) {
        try {
          callbacksRef.current.onCleanup?.(userState);
        } catch {
          // Swallow user cleanup errors during unmount.
        }
      }
      try {
        context.unconfigure();
      } catch {
        // Context may already be invalid if device was lost.
      }
    };
  }, [gpu.isReady, gpu.device, gpu.adapter, gpu.preferredFormat, alphaMode, maxDpr, statsIntervalMs]);

  const effectiveError = runtimeError ?? gpu.error;
  const showFallback =
    gpu.status === 'unsupported' ||
    gpu.status === 'lost' ||
    gpu.status === 'error' ||
    Boolean(runtimeError);

  if (showFallback) {
    const fallbackStatus: WebGPUCanvasFallbackInfo['status'] =
      gpu.status === 'unsupported'
        ? 'unsupported'
        : gpu.status === 'lost'
          ? 'lost'
          : 'error';

    return (
      <div className={containerClassName} style={{ position: 'relative', ...containerStyle }}>
        {renderFallbackNode(fallback, {
          status: fallbackStatus,
          reason: gpu.unsupportedReason,
          error: effectiveError,
          retry: () => {
            setRuntimeError(null);
            void gpu.reinitialize();
          },
        })}
      </div>
    );
  }

  return (
    <div
      className={containerClassName}
      style={{ position: 'relative', ...containerStyle }}
    >
      <canvas
        ref={canvasRef}
        className={className}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          ...style,
        }}
        {...canvasProps}
      />
      {!gpu.isReady && loading ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          {loading}
        </div>
      ) : null}
    </div>
  );
}
