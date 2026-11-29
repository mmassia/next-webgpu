'use client';

import { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  WebGPUCanvas,
  formatUnsupportedReason,
  type WebGPUFrameStats,
} from 'next-webgpu';
import { Button } from '@/components/ui/button';
import particlesComputeShader from '@/shaders/particles-compute.wgsl';
import particlesRenderShader from '@/shaders/particles-render.wgsl';

interface ParticleState {
  computePipeline: GPUComputePipeline;
  renderPipeline: GPURenderPipeline;
  uniformBuffer: GPUBuffer;
  particleBuffer: GPUBuffer;
  computeBindGroup: GPUBindGroup;
  renderBindGroup: GPUBindGroup;
  count: number;
}

const COUNTS = [8192, 32768, 65536] as const;

export function ParticleComputeDemo() {
  const [count, setCount] = useState<number>(32768);
  const [stats, setStats] = useState<WebGPUFrameStats | null>(null);
  const pointerRef = useRef({ x: 0, y: 0, force: 1.0 });

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-black">
      <div className="relative h-[430px] w-full bg-black">
        <WebGPUCanvas<ParticleState>
          key={count}
          onStats={setStats}
          containerClassName="h-full w-full"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
            const ny = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
            pointerRef.current.x = nx;
            pointerRef.current.y = ny;
          }}
          onPointerDown={() => {
            pointerRef.current.force = -2.2;
          }}
          onPointerUp={() => {
            pointerRef.current.force = 1.0;
          }}
          onPointerLeave={() => {
            pointerRef.current.force = 0.6;
          }}
          fallback={({ reason, error, retry }) => (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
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
            const computeModule = device.createShaderModule({
              label: 'particles-compute-wgsl',
              code: particlesComputeShader,
            });
            const renderModule = device.createShaderModule({
              label: 'particles-render-wgsl',
              code: particlesRenderShader,
            });

            const computePipeline = device.createComputePipeline({
              label: 'particles-compute',
              layout: 'auto',
              compute: { module: computeModule, entryPoint: 'simulate' },
            });

            const renderPipeline = device.createRenderPipeline({
              label: 'particles-render',
              layout: 'auto',
              vertex: { module: renderModule, entryPoint: 'vs_main' },
              fragment: {
                module: renderModule,
                entryPoint: 'fs_main',
                targets: [
                  {
                    format,
                    blend: {
                      color: {
                        srcFactor: 'src-alpha',
                        dstFactor: 'one',
                        operation: 'add',
                      },
                      alpha: {
                        srcFactor: 'one',
                        dstFactor: 'one',
                        operation: 'add',
                      },
                    },
                  },
                ],
              },
              primitive: { topology: 'triangle-list' },
            });

            const uniformBuffer = device.createBuffer({
              size: 32,
              usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
            });

            const initial = new Float32Array(count * 4);
            for (let i = 0; i < count; i++) {
              const angle = Math.random() * Math.PI * 2;
              const radius = Math.sqrt(Math.random()) * 0.9;
              initial[i * 4] = Math.cos(angle) * radius;
              initial[i * 4 + 1] = Math.sin(angle) * radius;
              initial[i * 4 + 2] = (Math.random() - 0.5) * 0.2;
              initial[i * 4 + 3] = (Math.random() - 0.5) * 0.2;
            }

            const particleBuffer = device.createBuffer({
              size: initial.byteLength,
              usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
            });
            device.queue.writeBuffer(particleBuffer, 0, initial);

            const computeBindGroup = device.createBindGroup({
              layout: computePipeline.getBindGroupLayout(0),
              entries: [
                { binding: 0, resource: { buffer: uniformBuffer } },
                { binding: 1, resource: { buffer: particleBuffer } },
              ],
            });

            const renderBindGroup = device.createBindGroup({
              layout: renderPipeline.getBindGroupLayout(0),
              entries: [
                { binding: 0, resource: { buffer: uniformBuffer } },
                { binding: 1, resource: { buffer: particleBuffer } },
              ],
            });

            return {
              computePipeline,
              renderPipeline,
              uniformBuffer,
              particleBuffer,
              computeBindGroup,
              renderBindGroup,
              count,
            };
          }}
          onFrame={({ device, context, width, height, time, deltaTime, state }) => {
            const aspect = width / Math.max(height, 1);
            const params = new Float32Array([
              deltaTime || 0.016,
              time,
              pointerRef.current.x,
              pointerRef.current.y,
              pointerRef.current.force,
              aspect,
              state.count,
              0,
            ]);
            device.queue.writeBuffer(state.uniformBuffer, 0, params);

            const encoder = device.createCommandEncoder();

            const computePass = encoder.beginComputePass();
            computePass.setPipeline(state.computePipeline);
            computePass.setBindGroup(0, state.computeBindGroup);
            computePass.dispatchWorkgroups(Math.ceil(state.count / 64));
            computePass.end();

            const renderPass = encoder.beginRenderPass({
              colorAttachments: [
                {
                  view: context.getCurrentTexture().createView(),
                  clearValue: { r: 0, g: 0, b: 0, a: 1 },
                  loadOp: 'clear',
                  storeOp: 'store',
                },
              ],
            });
            renderPass.setPipeline(state.renderPipeline);
            renderPass.setBindGroup(0, state.renderBindGroup);
            renderPass.draw(6, state.count);
            renderPass.end();

            device.queue.submit([encoder.finish()]);
          }}
          onCleanup={(state) => {
            state?.uniformBuffer.destroy();
            state?.particleBuffer.destroy();
          }}
        />

        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5 font-mono text-[11px] tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-black/75 px-2.5 py-1 text-foreground backdrop-blur-md">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            {count.toLocaleString()} particles · {stats ? `${stats.fps} fps` : 'compute'}
          </span>
          <span className="rounded-md border border-white/10 bg-black/75 px-2.5 py-1 text-muted-foreground backdrop-blur-md">
            Move to attract · Hold click to repel
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-4 py-3 text-xs">
        <span className="text-muted-foreground">
          Simulated on GPU via{' '}
          <code className="font-mono text-foreground">@compute @workgroup_size(64)</code>
        </span>
        <div className="flex items-center gap-1">
          {COUNTS.map((n) => (
            <Button
              key={n}
              type="button"
              size="sm"
              variant={count === n ? 'default' : 'ghost'}
              onClick={() => setCount(n)}
              className="h-7 px-2.5 font-mono text-xs"
            >
              {(n / 1024).toFixed(0)}k
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
