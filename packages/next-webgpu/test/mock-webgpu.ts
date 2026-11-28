import { vi } from 'vitest';

export interface MockWebGPUHandle {
  gpu: GPU;
  adapter: GPUAdapter;
  readonly device: GPUDevice;
  triggerDeviceLost: (info?: Partial<GPUDeviceLostInfo>) => void;
  restore: () => void;
}

export function installMockWebGPU(overrides?: {
  adapterNull?: boolean;
  requestDeviceError?: Error;
  compilationErrors?: Array<{ type: 'error' | 'warning'; lineNum: number; linePos: number; message: string }>;
}): MockWebGPUHandle {
  const originalGpu = (navigator as Navigator & { gpu?: GPU }).gpu;
  const originalIsSecureContext = Object.getOwnPropertyDescriptor(window, 'isSecureContext');

  Object.defineProperty(window, 'isSecureContext', {
    configurable: true,
    value: true,
  });

  let resolveLatestLost!: (info: GPUDeviceLostInfo) => void;
  let latestDevice: GPUDevice;

  function createMockDevice(): GPUDevice {
    const lostPromise = new Promise<GPUDeviceLostInfo>((resolve) => {
      resolveLatestLost = resolve;
    });

    const submitMock = vi.fn();
    const createCommandEncoderMock = vi.fn(() => {
      const pass = {
        setPipeline: vi.fn(),
        setBindGroup: vi.fn(),
        dispatchWorkgroups: vi.fn(),
        end: vi.fn(),
      };
      return {
        beginComputePass: vi.fn(() => pass),
        copyBufferToBuffer: vi.fn(),
        finish: vi.fn(() => ({}) as GPUCommandBuffer),
      } as unknown as GPUCommandEncoder;
    });

    return {
      lost: lostPromise,
      limits: {
        maxTextureDimension2D: 8192,
        maxBufferSize: 268435456,
      } as unknown as GPUSupportedLimits,
      features: new Set(['float32-filterable']) as unknown as GPUSupportedFeatures,
      queue: {
        submit: submitMock,
        writeBuffer: vi.fn(),
      } as unknown as GPUQueue,
      destroy: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      createShaderModule: vi.fn(() => ({
        getCompilationInfo: vi.fn(async () => ({
          messages: overrides?.compilationErrors ?? [],
        })),
      })),
      createComputePipelineAsync: vi.fn(async () => ({ label: 'mock-compute-pipeline' })),
      createCommandEncoder: createCommandEncoderMock,
      createBuffer: vi.fn((desc: GPUBufferDescriptor) => {
        const data = new Uint8Array(desc.size);
        data.set([10, 20, 30, 40].slice(0, desc.size));
        return {
          size: desc.size,
          mapAsync: vi.fn(async () => {}),
          getMappedRange: vi.fn(() => data.buffer),
          unmap: vi.fn(),
          destroy: vi.fn(),
        } as unknown as GPUBuffer;
      }),
    } as unknown as GPUDevice;
  }

  latestDevice = createMockDevice();
  let firstRequest = true;

  const adapter = {
    info: {
      vendor: 'apple',
      architecture: 'metal-3',
      device: 'Apple M3 Pro',
      description: 'Apple M3 Pro GPU',
    },
    isFallbackAdapter: false,
    features: new Set(['float32-filterable', 'timestamp-query']) as unknown as GPUSupportedFeatures,
    limits: {
      maxTextureDimension2D: 16384,
      maxBufferSize: 1073741824,
      maxComputeInvocationsPerWorkgroup: 1024,
      maxBindGroups: 4,
    } as unknown as GPUSupportedLimits,
    requestDevice: vi.fn(async () => {
      if (overrides?.requestDeviceError) {
        throw overrides.requestDeviceError;
      }
      if (firstRequest) {
        firstRequest = false;
        return latestDevice;
      }
      latestDevice = createMockDevice();
      return latestDevice;
    }),
  } as unknown as GPUAdapter;

  const gpu = {
    requestAdapter: vi.fn(async () => (overrides?.adapterNull ? null : adapter)),
    getPreferredCanvasFormat: vi.fn(() => 'bgra8unorm' as GPUTextureFormat),
  } as unknown as GPU;

  Object.defineProperty(navigator, 'gpu', {
    configurable: true,
    value: gpu,
  });

  // Expose WebGPU bitmask globals for buffer helpers
  (globalThis as Record<string, unknown>).GPUBufferUsage = {
    MAP_READ: 0x0001,
    COPY_DST: 0x0008,
  };
  (globalThis as Record<string, unknown>).GPUMapMode = {
    READ: 0x0001,
  };

  return {
    gpu,
    adapter,
    get device() {
      return latestDevice;
    },
    triggerDeviceLost(info?: Partial<GPUDeviceLostInfo>) {
      resolveLatestLost({
        reason: info?.reason ?? 'unknown',
        message: info?.message ?? 'Simulated GPU reset',
      } as GPUDeviceLostInfo);
    },
    restore() {
      if (originalGpu === undefined) {
        delete (navigator as unknown as Record<string, unknown>).gpu;
      } else {
        Object.defineProperty(navigator, 'gpu', {
          configurable: true,
          value: originalGpu,
        });
      }
      if (originalIsSecureContext) {
        Object.defineProperty(window, 'isSecureContext', originalIsSecureContext);
      }
    },
  };
}
