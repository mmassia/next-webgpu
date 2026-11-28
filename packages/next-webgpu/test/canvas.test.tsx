import { describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { WebGPUCanvas } from '../src/canvas';
import { installMockWebGPU } from './mock-webgpu';

describe('<WebGPUCanvas />', () => {
  it('renders custom fallback when WebGPU is unsupported', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    delete (navigator as unknown as Record<string, unknown>).gpu;

    const { findByText } = render(
      <WebGPUCanvas
        fallback={({ reason }) => <div>Custom fallback: {reason}</div>}
      />,
    );

    expect(await findByText('Custom fallback: no-navigator-gpu')).toBeInTheDocument();
  });

  it('configures the canvas context, calls onInit, runs onFrame, and cleans up on unmount', async () => {
    const mock = installMockWebGPU();
    const configure = vi.fn();
    const unconfigure = vi.fn();

    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        configure,
        unconfigure,
        getCurrentTexture: vi.fn(),
      } as unknown as GPUCanvasContext);

    const onInit = vi.fn(() => ({ pipelineId: 'aurora' }));
    const onFrame = vi.fn();
    const onCleanup = vi.fn();

    try {
      const { unmount } = render(
        <WebGPUCanvas
          onInit={onInit}
          onFrame={onFrame}
          onCleanup={onCleanup}
          maxDpr={2}
        />,
      );

      await waitFor(() => {
        expect(configure).toHaveBeenCalledWith(
          expect.objectContaining({
            device: mock.device,
            format: 'bgra8unorm',
            alphaMode: 'premultiplied',
          }),
        );
        expect(onInit).toHaveBeenCalledTimes(1);
      });

      await waitFor(() => {
        expect(onFrame).toHaveBeenCalled();
      });

      expect(onFrame.mock.calls[0][0].state).toEqual({ pipelineId: 'aurora' });

      unmount();
      expect(onCleanup).toHaveBeenCalledWith({ pipelineId: 'aurora' });
      expect(unconfigure).toHaveBeenCalled();
    } finally {
      getContextSpy.mockRestore();
      mock.restore();
    }
  });
});
