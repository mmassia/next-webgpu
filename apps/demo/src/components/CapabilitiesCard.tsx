'use client';

import { useWebGPU, formatUnsupportedReason } from 'next-webgpu';

function formatBytes(bytes: number | undefined): string {
  if (!bytes) return '—';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function CapabilitiesCard() {
  const gpu = useWebGPU();

  if (gpu.status === 'idle' || gpu.status === 'initializing') {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
        Probing GPU adapter and capabilities…
      </div>
    );
  }

  if (!gpu.isReady || !gpu.capabilities?.supported) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-amber-200">
              WebGPU Not Available in This Browser
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              {gpu.error?.message || formatUnsupportedReason(gpu.unsupportedReason)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void gpu.reinitialize()}
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
          >
            Re-check
          </button>
        </div>
      </div>
    );
  }

  const { adapterInfo, limits, features, preferredFormat } = gpu.capabilities;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
            <h3 className="text-base font-semibold text-white">
              {adapterInfo?.description || adapterInfo?.device || 'WebGPU Ready'}
            </h3>
          </div>
          <p className="mt-1 font-mono text-xs text-slate-400">
            vendor: {adapterInfo?.vendor} · arch: {adapterInfo?.architecture} · format:{' '}
            {preferredFormat}
          </p>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300">
          status: {gpu.status}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            Max Buffer Size
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-cyan-300">
            {formatBytes(limits?.maxBufferSize)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            Max Storage Binding
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-cyan-300">
            {formatBytes(limits?.maxStorageBufferBindingSize)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            Max 2D Texture
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-cyan-300">
            {limits?.maxTextureDimension2D?.toLocaleString() ?? '—'} px
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            Workgroup Invocations
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-cyan-300">
            {limits?.maxComputeInvocationsPerWorkgroup ?? '—'}
          </div>
        </div>
      </div>

      <div>
        <div className="mb-2 text-xs font-medium text-slate-400">
          Supported Adapter Features ({features.length})
        </div>
        <div className="flex flex-wrap gap-1.5">
          {features.length > 0 ? (
            features.map((feat) => (
              <span
                key={feat}
                className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-slate-300"
              >
                {feat}
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-500">Core WebGPU feature set</span>
          )}
        </div>
      </div>
    </div>
  );
}
