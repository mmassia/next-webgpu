'use client';

import { useRef, useState } from 'react';
import {
  WebGPUCanvas,
  formatUnsupportedReason,
  type WebGPUFrameStats,
} from 'next-webgpu';
import auroraShader from '@/shaders/aurora.wgsl';

interface AuroraPipelineState {
  pipeline: GPURenderPipeline;
  uniformBuffer: GPUBuffer;
  bindGroup: GPUBindGroup;
}

const PALETTES = [
  { id: 0, label: 'Cyber Cyan' },
  { id: 1, label: 'Solar Magenta' },
  { id: 2, label: 'Emerald Pulse' },
];

export function AuroraDemo() {
  const [speed, setSpeed] = useState(1.0);
  const [palette, setPalette] = useState(0);
  const [paused, setPaused] = useState(false);
  const [maxDpr, setMaxDpr] = useState(2);
  const [stats, setStats] = useState<WebGPUFrameStats | null>(null);

  const pointerRef = useRef({ x: 0.5, y: 0.5 });
  const controlsRef = useRef({ speed, palette });
  controlsRef.current = { speed, palette };

  return (
    <div className="space-y-4">
      <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
        <WebGPUCanvas<AuroraPipelineState>
          paused={paused}
          maxDpr={maxDpr}
          onStats={setStats}
          containerClassName="h-full w-full"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            pointerRef.current = {
              x: (e.clientX - rect.left) / Math.max(rect.width, 1),
              y: 1 - (e.clientY - rect.top) / Math.max(rect.height, 1),
            };
          }}
          loading={
            <div className="rounded-lg bg-slate-900/90 px-4 py-2 text-xs text-slate-300">
              Initializing WebGPU pipeline…
            </div>
          }
          fallback={({ reason, error, retry }) => (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                Graceful Fallback Active
              </div>
              <p className="max-w-md text-sm text-slate-300">
                {error?.message || formatUnsupportedReason(reason)}
              </p>
              <button
                type="button"
                onClick={retry}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Retry WebGPU
              </button>
            </div>
          )}
          onInit={({ device, format }) => {
            const module = device.createShaderModule({
              label: 'aurora-shader',
              code: auroraShader,
            });

            const pipeline = device.createRenderPipeline({
              label: 'aurora-pipeline',
              layout: 'auto',
              vertex: { module, entryPoint: 'vs_main' },
              fragment: {
                module,
                entryPoint: 'fs_main',
                targets: [{ format }],
              },
              primitive: { topology: 'triangle-list' },
            });

            const uniformBuffer = device.createBuffer({
              label: 'aurora-uniforms',
              size: 32,
              usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
            });

            const bindGroup = device.createBindGroup({
              layout: pipeline.getBindGroupLayout(0),
              entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
            });

            return { pipeline, uniformBuffer, bindGroup };
          }}
          onFrame={({ device, context, width, height, time, state }) => {
            const uniforms = new Float32Array([
              width,
              height,
              pointerRef.current.x,
              pointerRef.current.y,
              time,
              controlsRef.current.speed,
              controlsRef.current.palette,
              1.15,
            ]);
            device.queue.writeBuffer(state.uniformBuffer, 0, uniforms);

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
            pass.setBindGroup(0, state.bindGroup);
            pass.draw(3);
            pass.end();
            device.queue.submit([encoder.finish()]);
          }}
          onCleanup={(state) => {
            state?.uniformBuffer.destroy();
          }}
        />

        {/* Floating telemetry pill */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-white/10 bg-slate-950/75 px-2.5 py-1 font-mono text-cyan-300 backdrop-blur">
            {stats ? `${stats.fps} FPS · ${stats.frameTimeMs}ms` : 'Move cursor over canvas'}
          </span>
          {stats ? (
            <span className="rounded-lg border border-white/10 bg-slate-950/75 px-2.5 py-1 font-mono text-slate-300 backdrop-blur">
              {stats.width}×{stats.height} ({stats.dpr}x DPR)
            </span>
          ) : null}
        </div>
      </div>

      {/* Interactive Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800/80 bg-slate-900/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPalette(p.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                palette === p.id
                  ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <label className="flex items-center gap-2">
            <span>Speed {speed.toFixed(1)}x</span>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.1}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-24 accent-cyan-400"
            />
          </label>

          <button
            type="button"
            onClick={() => setMaxDpr((d) => (d === 2 ? 1 : 2))}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 font-mono text-xs text-slate-200 hover:bg-slate-700"
          >
            maxDpr: {maxDpr}
          </button>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-700"
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </div>
    </div>
  );
}
