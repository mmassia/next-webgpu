'use client';

import { useRef, useState } from 'react';
import {
  WebGPUCanvas,
  formatUnsupportedReason,
  type WebGPUFrameStats,
} from 'next-webgpu';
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
    <div className="space-y-4">
      <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#04060c] shadow-2xl">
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
              <p className="max-w-md text-sm text-slate-300">
                {error?.message || formatUnsupportedReason(reason)}
              </p>
              <button
                type="button"
                onClick={retry}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
              >
                Retry WebGPU
              </button>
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

            // 1. Compute simulation pass
            const computePass = encoder.beginComputePass();
            computePass.setPipeline(state.computePipeline);
            computePass.setBindGroup(0, state.computeBindGroup);
            computePass.dispatchWorkgroups(Math.ceil(state.count / 64));
            computePass.end();

            // 2. Instanced render pass
            const renderPass = encoder.beginRenderPass({
              colorAttachments: [
                {
                  view: context.getCurrentTexture().createView(),
                  clearValue: { r: 0.015, g: 0.022, b: 0.048, a: 1 },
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

        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-white/10 bg-slate-950/80 px-2.5 py-1 font-mono text-fuchsia-300 backdrop-blur">
            {count.toLocaleString()} GPU Particles · {stats ? `${stats.fps} FPS` : 'Compute Shader'}
          </span>
          <span className="rounded-lg border border-white/10 bg-slate-950/80 px-2.5 py-1 text-slate-300 backdrop-blur">
            Move to attract · Hold click to repel
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/60 p-4 text-xs">
        <span className="text-slate-400">
          Simulated 100% on the GPU via <code className="text-slate-200">@compute @workgroup_size(64)</code>
        </span>
        <div className="flex items-center gap-2">
          {COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCount(n)}
              className={`rounded-lg px-3 py-1.5 font-mono transition ${
                count === n
                  ? 'bg-fuchsia-500/20 text-fuchsia-200 ring-1 ring-fuchsia-400/40'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {(n / 1024).toFixed(0)}k
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
