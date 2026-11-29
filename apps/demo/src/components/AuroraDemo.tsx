'use client';

import { useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  WebGPUCanvas,
  formatUnsupportedReason,
  type WebGPUFrameStats,
} from 'next-webgpu';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import auroraShader from '@/shaders/aurora.wgsl';

interface AuroraPipelineState {
  pipeline: GPURenderPipeline;
  uniformBuffer: GPUBuffer;
  bindGroup: GPUBindGroup;
}

const PALETTES = [
  { id: 0, label: 'Obsidian' },
  { id: 1, label: 'Spectrum' },
  { id: 2, label: 'Emerald' },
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
    <div className="overflow-hidden rounded-lg border border-border bg-black">
      <div className="relative h-[430px] w-full bg-black">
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
            <span className="rounded-md border border-border bg-black/90 px-3 py-1.5 font-mono text-xs text-muted-foreground">
              Initializing WebGPU…
            </span>
          }
          fallback={({ reason, error, retry }) => (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                Fallback Mode
              </span>
              <p className="max-w-md text-sm text-muted-foreground">
                {error?.message || formatUnsupportedReason(reason)}
              </p>
              <Button variant="outline" size="sm" onClick={retry}>
                <RotateCcw className="size-3.5" />
                Retry
              </Button>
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
              1.1,
            ]);
            device.queue.writeBuffer(state.uniformBuffer, 0, uniforms);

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

        {/* Minimal telemetry overlay */}
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-black/75 px-2.5 py-1 text-foreground backdrop-blur-md">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            {stats ? `${stats.fps} fps · ${stats.frameTimeMs}ms` : 'Move cursor'}
          </span>
          {stats ? (
            <span className="rounded-md border border-white/10 bg-black/75 px-2.5 py-1 text-muted-foreground backdrop-blur-md">
              {stats.width}×{stats.height} · {stats.dpr}x
            </span>
          ) : null}
        </div>
      </div>

      {/* Hairline-separated monochrome toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-card px-4 py-3">
        <div className="flex items-center gap-1">
          {PALETTES.map((p) => (
            <Button
              key={p.id}
              type="button"
              size="sm"
              variant={palette === p.id ? 'default' : 'ghost'}
              onClick={() => setPalette(p.id)}
              className="h-7 px-2.5 text-xs"
            >
              {p.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              Speed {speed.toFixed(1)}×
            </span>
            <Slider
              min={0.2}
              max={2.5}
              step={0.1}
              value={[speed]}
              onValueChange={([v]) => setSpeed(v)}
              className="w-24"
              aria-label="Animation speed"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMaxDpr((d) => (d === 2 ? 1 : 2))}
            className="h-7 px-2.5 font-mono text-[11px]"
          >
            DPR {maxDpr}x
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPaused((p) => !p)}
            className="h-7 px-2.5 text-xs"
          >
            {paused ? <Play className="size-3" /> : <Pause className="size-3" />}
            {paused ? 'Resume' : 'Pause'}
          </Button>
        </div>
      </div>
    </div>
  );
}
