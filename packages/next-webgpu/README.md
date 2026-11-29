# next-webgpu

**SSR-safe WebGPU hooks, resilient canvas component, compute shader helpers, and `.wgsl` loader plugin for Next.js App Router.**

See the [live interactive demo](https://next-webgpu.vercel.app) and full documentation at the [GitHub repository](https://github.com/mmassia/next-webgpu).

## Install

```bash
npm install next-webgpu
```

## Quick Start

```ts
// next.config.ts
import { withWebGPU } from 'next-webgpu/config';
export default withWebGPU({ reactStrictMode: true });
```

```tsx
'use client';
import { WebGPUCanvas } from 'next-webgpu';
import shader from './aurora.wgsl';

export function ShaderView() {
  return (
    <WebGPUCanvas
      maxDpr={2}
      fallback={<div>WebGPU is not supported in this browser.</div>}
      onInit={({ device, format }) => {
        const module = device.createShaderModule({ code: shader });
        return device.createRenderPipeline({
          layout: 'auto',
          vertex: { module, entryPoint: 'vs_main' },
          fragment: { module, entryPoint: 'fs_main', targets: [{ format }] },
        });
      }}
      onFrame={({ device, context, state: pipeline }) => {
        const encoder = device.createCommandEncoder();
        const pass = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: context.getCurrentTexture().createView(),
              clearValue: { r: 0, g: 0, b: 0, a: 1 },
              loadOp: 'clear',
              storeOp: 'store',
            },
          ],
        });
        pass.setPipeline(pipeline);
        pass.draw(3);
        pass.end();
        device.queue.submit([encoder.finish()]);
      }}
    />
  );
}
```
