# next-webgpu

**SSR-safe WebGPU hooks, resilient canvas component, compute shader helpers, and `.wgsl` loader plugin for Next.js App Router.**

**[Live Demo → next-webgpu.vercel.app](https://next-webgpu.vercel.app)**

[![npm version](https://img.shields.io/npm/v/next-webgpu.svg)](https://www.npmjs.com/package/next-webgpu)
[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](./LICENSE)

---

## Why `next-webgpu`?

Using WebGPU inside a Next.js App Router app usually means rewriting the same brittle boilerplate every time:

- Guarding `navigator.gpu` so SSR and React hydration don't crash
- Wiring up `ResizeObserver`, clamped `devicePixelRatio`, and `context.configure()`
- Handling `device.lost` recovery and StrictMode double-mount cleanup without leaking GPU devices
- Pausing render loops when tabs go into the background
- Configuring both Webpack **and** Turbopack to import `.wgsl` shader files

`next-webgpu` wraps all of that into a tiny, zero-dependency toolkit.

## Features

- **100% SSR-Safe** — drop `<WebGPUCanvas />` and `useWebGPU()` straight into App Router client components without `next/dynamic({ ssr: false })`.
- **Shared Device Pooling (`<WebGPUProvider>`)** — reuse one `GPUDevice` across multiple canvases and compute hooks, with automatic `device.lost` recovery.
- **Auto-Resizing `<WebGPUCanvas />`** — `ResizeObserver`, clamped `maxDpr`, tab-visibility throttling (`pauseWhenHidden`), FPS/frame-time stats (`onStats`), and typed graceful fallbacks.
- **Compute Shader Hook (`useComputeShader`)** — async pipeline compilation with line-numbered WGSL error messages, `dispatch()`, and `readBuffer()` staging readback.
- **Next.js Config Plugin (`withWebGPU`)** — import `.wgsl` / `.glsl` files as UTF-8 strings in **both Webpack and Turbopack**, plus optional COOP/COEP headers for `SharedArrayBuffer`.

---

## Quick Start

### 1. Install

```bash
npm install next-webgpu
```

### 2. Enable `.wgsl` imports in `next.config.ts` *(optional)*

```ts
import type { NextConfig } from 'next';
import { withWebGPU } from 'next-webgpu/config';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default withWebGPU(nextConfig);
```

Add `next-webgpu/wgsl` to your `tsconfig.json` types (or `/// <reference types="next-webgpu/wgsl" />`) for TypeScript `.wgsl` module support.

### 3. Render a WebGPU Canvas

```tsx
'use client';

import { WebGPUCanvas } from 'next-webgpu';
import shaderCode from './shader.wgsl';

export function ShaderHero() {
  return (
    <WebGPUCanvas
      maxDpr={2}
      fallback={({ reason }) => <div>WebGPU unavailable ({reason})</div>}
      onInit={({ device, format }) => {
        const module = device.createShaderModule({ code: shaderCode });
        const pipeline = device.createRenderPipeline({
          layout: 'auto',
          vertex: { module, entryPoint: 'vs_main' },
          fragment: { module, entryPoint: 'fs_main', targets: [{ format }] },
        });
        return { pipeline };
      }}
      onFrame={({ device, context, state }) => {
        const encoder = device.createCommandEncoder();
        const pass = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: context.getCurrentTexture().createView(),
              clearValue: { r: 0.02, g: 0.03, b: 0.06, a: 1 },
              loadOp: 'clear',
              storeOp: 'store',
            },
          ],
        });
        pass.setPipeline(state.pipeline);
        pass.draw(3);
        pass.end();
        device.queue.submit([encoder.finish()]);
      }}
    />
  );
}
```

### 4. Run GPU Compute Shaders with `useComputeShader`

```tsx
'use client';

import { useComputeShader } from 'next-webgpu';
import computeCode from './sim.wgsl';

export function ComputeRunner() {
  const { ready, error, dispatch, readBuffer } = useComputeShader({
    code: computeCode,
    entryPoint: 'main',
  });

  // dispatch({ bindGroups: [bg], workgroups: [Math.ceil(count / 64)] })
  // const bytes = await readBuffer(outputBuffer)
}
```

---

## API Overview

| Export | Entrypoint | Description |
| --- | --- | --- |
| `<WebGPUProvider>` | `next-webgpu` | Shares a single `GPUAdapter` + `GPUDevice` with automatic `device.lost` recovery. |
| `<WebGPUCanvas />` | `next-webgpu` | SSR-safe, DPR-clamped, auto-resizing render loop canvas with `fallback` and `onStats`. |
| `useWebGPU()` | `next-webgpu` | Access `{ status, isReady, device, adapter, capabilities, preferredFormat, reinitialize }`. |
| `useWebGPUCapabilities()` | `next-webgpu` | Lightweight async probe of adapter info, limits, and features without creating a device. |
| `useComputeShader()` | `next-webgpu` | Async WGSL compute pipeline compilation + `dispatch()` + `readBuffer()`. |
| `probeWebGPUCapabilities()` | `next-webgpu` | Imperative SSR-safe capability probe. |
| `withWebGPU()` | `next-webgpu/config` | Next.js Webpack + Turbopack `.wgsl`/`.glsl` loader & optional COOP/COEP headers. |

---

## Local Development (Monorepo)

```bash
npm install
npm run build:lib
npm test
npm run dev       # Launches the interactive Next.js showcase at http://localhost:3000
```

### Deploy the Demo to Vercel

Point Vercel at this repository with **Root Directory** set to `apps/demo` (or deploy from the root using the workspace build command `npm run build:lib && npm run build --workspace=demo`).

## License

MIT
