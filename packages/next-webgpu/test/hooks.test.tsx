import { describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { WebGPUProvider } from '../src/context';
import { useComputeShader, useWebGPU } from '../src/hooks';
import { installMockWebGPU } from './mock-webgpu';

describe('WebGPUProvider & hooks', () => {
  it('initializes a shared GPUDevice inside WebGPUProvider', async () => {
    const mock = installMockWebGPU();
    try {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <WebGPUProvider>{children}</WebGPUProvider>
      );

      const { result } = renderHook(() => useWebGPU(), { wrapper });

      await waitFor(() => {
        expect(result.current.status).toBe('ready');
      });

      expect(result.current.isReady).toBe(true);
      expect(result.current.device).toBe(mock.device);
      expect(result.current.preferredFormat).toBe('bgra8unorm');
      expect(result.current.capabilities?.adapterInfo?.device).toBe('Apple M3 Pro');
    } finally {
      mock.restore();
    }
  });

  it('auto-recovers when device.lost fires with non-destroyed reason', async () => {
    const mock = installMockWebGPU();
    const onDeviceLost = vi.fn();
    try {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <WebGPUProvider onDeviceLost={onDeviceLost} maxRecoveryAttempts={2}>
          {children}
        </WebGPUProvider>
      );

      const { result } = renderHook(() => useWebGPU(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      act(() => {
        mock.triggerDeviceLost({ reason: 'unknown', message: 'Driver reset' });
      });

      await waitFor(() => {
        expect(onDeviceLost).toHaveBeenCalledTimes(1);
        expect(result.current.recoveryCount).toBe(1);
        expect(result.current.status).toBe('ready');
      });
    } finally {
      mock.restore();
    }
  });

  it('compiles a compute shader, dispatches workgroups, and reads back a buffer', async () => {
    const mock = installMockWebGPU();
    try {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <WebGPUProvider>{children}</WebGPUProvider>
      );

      const { result } = renderHook(
        () =>
          useComputeShader({
            code: '@compute @workgroup_size(64) fn main() {}',
            label: 'test-compute',
          }),
        { wrapper },
      );

      await waitFor(() => {
        expect(result.current.ready).toBe(true);
      });

      act(() => {
        result.current.dispatch({
          bindGroups: [{} as GPUBindGroup],
          workgroups: [16, 1, 1],
        });
      });

      expect(mock.device.queue.submit).toHaveBeenCalled();

      const bytes = await result.current.readBuffer({ size: 4 } as GPUBuffer, 4);
      expect(Array.from(bytes)).toEqual([10, 20, 30, 40]);
    } finally {
      mock.restore();
    }
  });

  it('surfaces WGSL compilation errors cleanly in useComputeShader', async () => {
    const mock = installMockWebGPU({
      compilationErrors: [
        { type: 'error', lineNum: 3, linePos: 12, message: 'unresolved value foo' },
      ],
    });
    try {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <WebGPUProvider>{children}</WebGPUProvider>
      );
      const { result } = renderHook(
        () => useComputeShader({ code: 'broken wgsl' }),
        { wrapper },
      );

      await waitFor(() => {
        expect(result.current.error?.message).toContain('Line 3:12');
      });
      expect(result.current.ready).toBe(false);
    } finally {
      mock.restore();
    }
  });

  it('renders cleanly outside a provider when WebGPU is unsupported', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    delete (navigator as unknown as Record<string, unknown>).gpu;

    function StatusBadge() {
      const gpu = useWebGPU();
      return <span data-testid="status">{gpu.status}</span>;
    }

    const { getByTestId } = render(<StatusBadge />);
    await waitFor(() => {
      expect(getByTestId('status').textContent).toBe('unsupported');
    });
  });
});
