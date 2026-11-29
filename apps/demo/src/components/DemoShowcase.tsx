'use client';

import { useState } from 'react';
import { Check, Copy, Cpu, Layers, Sparkles } from 'lucide-react';
import { WebGPUProvider } from 'next-webgpu';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AuroraDemo } from './AuroraDemo';
import { ParticleComputeDemo } from './ParticleComputeDemo';
import { CapabilitiesCard } from './CapabilitiesCard';

type DemoTab = 'aurora' | 'particles' | 'inspector';

const SNIPPETS: Record<DemoTab, { filename: string; code: string }> = {
  aurora: {
    filename: 'components/hero-shader.tsx',
    code: `'use client';

import { WebGPUCanvas } from 'next-webgpu';
import auroraShader from '@/shaders/aurora.wgsl';

export function HeroShader() {
  return (
    <WebGPUCanvas
      maxDpr={2}
      fallback={<div className="bg-neutral-950" />}
      onInit={({ device, format }) => {
        const module = device.createShaderModule({ code: auroraShader });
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
          colorAttachments: [{
            view: context.getCurrentTexture().createView(),
            clearValue: { r: 0, g: 0, b: 0, a: 1 },
            loadOp: 'clear',
            storeOp: 'store',
          }],
        });
        pass.setPipeline(state.pipeline);
        pass.draw(3);
        pass.end();
        device.queue.submit([encoder.finish()]);
      }}
    />
  );
}`,
  },
  particles: {
    filename: 'next.config.ts',
    code: `import type { NextConfig } from 'next';
import { withWebGPU } from 'next-webgpu/config';

// Enables .wgsl / .glsl raw imports in both Webpack & Turbopack
const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default withWebGPU(nextConfig);`,
  },
  inspector: {
    filename: 'components/gpu-inspector.tsx',
    code: `'use client';

import { useWebGPU, formatUnsupportedReason } from 'next-webgpu';

export function GpuInspector() {
  const { isReady, capabilities, unsupportedReason } = useWebGPU();

  if (!isReady) {
    return <p>{formatUnsupportedReason(unsupportedReason)}</p>;
  }

  return <pre>{JSON.stringify(capabilities?.adapterInfo, null, 2)}</pre>;
}`,
  },
};

export function DemoShowcase() {
  const [tab, setTab] = useState<DemoTab>('aurora');
  const [gpuError, setGpuError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const snippet = SNIPPETS[tab];

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(snippet.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable.
    }
  };

  return (
    <WebGPUProvider
      powerPreference="high-performance"
      autoRecover
      onUncapturedError={(event) => {
        console.error('[next-webgpu uncaptured error]', event.error.message);
        setGpuError(event.error.message);
      }}
    >
      <div id="demo" className="space-y-4">
        {gpuError ? (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 font-mono text-xs text-red-200">
            WebGPU Error: {gpuError}
          </div>
        ) : null}

        <Tabs value={tab} onValueChange={(v) => setTab(v as DemoTab)}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="aurora">
                <Sparkles className="size-3.5" />
                Shader Canvas
              </TabsTrigger>
              <TabsTrigger value="particles">
                <Layers className="size-3.5" />
                Compute (65k)
              </TabsTrigger>
              <TabsTrigger value="inspector">
                <Cpu className="size-3.5" />
                Adapter
              </TabsTrigger>
            </TabsList>

            <span className="font-mono text-[11px] text-muted-foreground">
              Shared GPUDevice via &lt;WebGPUProvider /&gt;
            </span>
          </div>

          <TabsContent value="aurora">
            <AuroraDemo />
          </TabsContent>
          <TabsContent value="particles">
            <ParticleComputeDemo />
          </TabsContent>
          <TabsContent value="inspector">
            <CapabilitiesCard />
          </TabsContent>
        </Tabs>

        {/* Minimal code snippet panel */}
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-2">
            <span className="font-mono text-xs text-muted-foreground">{snippet.filename}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCopyCode}
              className="h-7 gap-1.5 px-2 font-mono text-[11px] text-muted-foreground hover:text-foreground"
            >
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <pre className="overflow-x-auto bg-black p-4 font-mono text-xs leading-relaxed text-neutral-300">
            <code>{snippet.code}</code>
          </pre>
        </div>
      </div>
    </WebGPUProvider>
  );
}
