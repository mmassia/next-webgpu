'use client';

import { useState } from 'react';
import { WebGPUProvider } from 'next-webgpu';
import { AuroraDemo } from './AuroraDemo';
import { ParticleComputeDemo } from './ParticleComputeDemo';
import { CapabilitiesCard } from './CapabilitiesCard';

type DemoTab = 'aurora' | 'particles' | 'inspector';

const SNIPPETS: Record<DemoTab, string> = {
  aurora: `import { WebGPUCanvas } from 'next-webgpu';
import auroraShader from '@/shaders/aurora.wgsl';

export function HeroShader() {
  return (
    <WebGPUCanvas
      maxDpr={2}
      fallback={<StaticHeroImage />}
      onInit={({ device, format }) => {
        const module = device.createShaderModule({ code: auroraShader });
        // Create render pipeline & uniform buffer once per device lifecycle
        return { pipeline, uniformBuffer, bindGroup };
      }}
      onFrame={({ device, context, time, state }) => {
        // Runs at 60-120fps, auto-pauses when tab is hidden
      }}
      onCleanup={(state) => state.uniformBuffer.destroy()}
    />
  );
}`,
  particles: `// next.config.ts — zero-config .wgsl imports for Webpack & Turbopack
import { withWebGPU } from 'next-webgpu/config';
export default withWebGPU({ reactStrictMode: true });

// Component — compute + instanced render pass in one frame
onFrame={({ device, context, deltaTime, state }) => {
  const encoder = device.createCommandEncoder();
  const compute = encoder.beginComputePass();
  compute.setPipeline(state.computePipeline);
  compute.dispatchWorkgroups(Math.ceil(state.count / 64));
  compute.end();
  // ...follow with instanced render pass
  device.queue.submit([encoder.finish()]);
});`,
  inspector: `import { useWebGPU, formatUnsupportedReason } from 'next-webgpu';

export function GpuStatus() {
  const { isReady, capabilities, unsupportedReason, reinitialize } = useWebGPU();

  if (!isReady) {
    return <p>{formatUnsupportedReason(unsupportedReason)}</p>;
  }

  return (
    <pre>{JSON.stringify(capabilities?.adapterInfo, null, 2)}</pre>
  );
}`,
};

export function DemoShowcase() {
  const [tab, setTab] = useState<DemoTab>('aurora');
  const [gpuError, setGpuError] = useState<string | null>(null);

  return (
    <WebGPUProvider
      powerPreference="high-performance"
      autoRecover
      onUncapturedError={(event) => {
        console.error('[next-webgpu uncaptured error]', event.error.message);
        setGpuError(event.error.message);
      }}
    >
      <section className="space-y-5">
        {gpuError ? (
          <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 font-mono text-xs text-red-200">
            WebGPU Error: {gpuError}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/70 p-1">
            {(
              [
                { id: 'aurora', label: '1. Shader Canvas' },
                { id: 'particles', label: '2. GPU Compute (65k Particles)' },
                { id: 'inspector', label: '3. Adapter Inspector' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
                  tab === item.id
                    ? 'bg-slate-800 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          {tab === 'aurora' && <AuroraDemo />}
          {tab === 'particles' && <ParticleComputeDemo />}
          {tab === 'inspector' && <CapabilitiesCard />}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#080c16]">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5 text-xs text-slate-400">
            <span className="font-mono">Quick Example</span>
            <span className="text-[11px] text-slate-500">SSR-safe · Next.js App Router</span>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-300">
            <code>{SNIPPETS[tab]}</code>
          </pre>
        </div>
      </section>
    </WebGPUProvider>
  );
}
