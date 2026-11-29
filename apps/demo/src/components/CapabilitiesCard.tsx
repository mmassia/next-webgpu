'use client';

import { RotateCcw } from 'lucide-react';
import { useWebGPU, formatUnsupportedReason } from 'next-webgpu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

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
      <Card>
        <CardContent className="py-12 text-center font-mono text-xs text-muted-foreground">
          Probing GPU adapter and limits…
        </CardContent>
      </Card>
    );
  }

  if (!gpu.isReady || !gpu.capabilities?.supported) {
    return (
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm">WebGPU Unavailable</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {gpu.error?.message || formatUnsupportedReason(gpu.unsupportedReason)}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void gpu.reinitialize()}>
            <RotateCcw className="size-3.5" />
            Re-check
          </Button>
        </CardHeader>
      </Card>
    );
  }

  const { adapterInfo, limits, features, preferredFormat } = gpu.capabilities;

  const metrics = [
    { label: 'Max Buffer Size', value: formatBytes(limits?.maxBufferSize) },
    { label: 'Max Storage Binding', value: formatBytes(limits?.maxStorageBufferBindingSize) },
    {
      label: 'Max 2D Texture',
      value: limits?.maxTextureDimension2D ? `${limits.maxTextureDimension2D.toLocaleString()} px` : '—',
    },
    {
      label: 'Workgroup Invocations',
      value: limits?.maxComputeInvocationsPerWorkgroup?.toLocaleString() ?? '—',
    },
  ];

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-400" />
            <h3 className="text-sm font-medium text-foreground">
              {adapterInfo?.description || adapterInfo?.device || 'WebGPU Adapter'}
            </h3>
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            vendor: {adapterInfo?.vendor} · arch: {adapterInfo?.architecture} · format:{' '}
            {preferredFormat}
          </p>
        </div>
        <Badge variant="secondary" className="font-mono text-[11px]">
          status: {gpu.status}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label} className="bg-black p-4">
            <div className="text-[11px] text-muted-foreground">{m.label}</div>
            <div className="mt-1.5 font-mono text-sm font-medium tabular-nums text-foreground">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-border p-5">
        <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>Supported Adapter Features</span>
          <span className="font-mono tabular-nums">{features.length}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {features.length > 0 ? (
            features.map((feat) => (
              <Badge key={feat} variant="outline" className="rounded-md font-mono text-[11px]">
                {feat}
              </Badge>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">Core WebGPU feature set</span>
          )}
        </div>
      </div>
    </div>
  );
}
