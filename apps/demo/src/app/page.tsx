import {
  ArrowUpRight,
  Cpu,
  FileCode2,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyInstallBar } from '@/components/CopyInstallBar';
import { DemoShowcase } from '@/components/DemoShowcase';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Zero SSR Crashes',
    desc: 'Defers all navigator.gpu access until client hydration. Drop straight into App Router without dynamic({ ssr: false }).',
  },
  {
    icon: Layers,
    title: 'Auto Resize & Clamped DPR',
    desc: 'ResizeObserver tracks container layout automatically and clamps devicePixelRatio to keep VRAM usage predictable.',
  },
  {
    icon: RefreshCw,
    title: 'device.lost Recovery',
    desc: 'Handles GPU resets and tab suspension cleanly with configurable auto-recovery and shared device pooling.',
  },
  {
    icon: FileCode2,
    title: 'Native .wgsl Imports',
    desc: 'Wrap next.config.ts with withWebGPU() to import .wgsl and .glsl files as strings in both Webpack and Turbopack.',
  },
  {
    icon: Cpu,
    title: 'Compute Shader Hook',
    desc: 'useComputeShader() compiles WGSL pipelines asynchronously with line-numbered errors, dispatch(), and readBuffer().',
  },
  {
    icon: Sparkles,
    title: 'Graceful Fallbacks',
    desc: 'Render custom CSS, WebGL, or static fallbacks with typed reason codes (insecure-context, no-adapter, no-navigator-gpu).',
  },
];

function Crosshair({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none select-none font-mono text-xs leading-none text-neutral-600 ${className ?? ''}`}
    >
      +
    </span>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky minimal Vercel navbar */}
      <header className="sticky top-0 z-50 border-b border-border bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-4 fill-foreground"
            >
              <path d="M8 1.5L15 14H1L8 1.5Z" />
            </svg>
            <span className="text-sm font-semibold tracking-tight">next-webgpu</span>
            <Badge variant="outline" className="hidden font-mono text-[10px] sm:inline-flex">
              v0.1.0
            </Badge>
          </div>

          <nav className="flex items-center gap-1 text-xs">
            <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
              <a href="#demo">Playground</a>
            </Button>
            <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
              <a href="#features">Primitives</a>
            </Button>
            <Button variant="outline" size="sm" asChild className="ml-1">
              <a
                href="https://github.com/mmassia/next-webgpu"
                target="_blank"
                rel="noreferrer"
              >
                GitHub
                <ArrowUpRight className="size-3.5" />
              </a>
            </Button>
          </nav>
        </div>
      </header>

      {/* Architectural hairline-bordered main column */}
      <main className="mx-auto max-w-5xl border-x border-border">
        {/* Hero */}
        <section className="vercel-grid relative border-b border-border px-6 py-20 sm:px-12 sm:py-24">
          <Crosshair className="absolute -bottom-[7px] -left-[5px]" />
          <Crosshair className="absolute -bottom-[7px] -right-[5px]" />

          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="secondary" className="mb-6 font-mono text-[11px]">
              Next.js 14–16 · Webpack &amp; Turbopack · Zero Dependencies
            </Badge>

            <h1 className="text-4xl font-semibold tracking-[-0.04em] text-foreground sm:text-6xl">
              WebGPU for Next.js.
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              SSR-safe React hooks, an auto-resizing{' '}
              <code className="font-mono text-[0.9em] text-foreground">&lt;WebGPUCanvas /&gt;</code>,
              automatic <code className="font-mono text-[0.9em] text-foreground">device.lost</code>{' '}
              recovery, and native{' '}
              <code className="font-mono text-[0.9em] text-foreground">.wgsl</code> imports.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <CopyInstallBar />
              <Button size="lg" asChild>
                <a
                  href="https://github.com/mmassia/next-webgpu"
                  target="_blank"
                  rel="noreferrer"
                >
                  Star on GitHub
                  <ArrowUpRight className="size-4" />
                </a>
              </Button>
            </div>
          </div>
        </section>

        {/* Interactive Demos */}
        <section className="relative border-b border-border px-6 py-12 sm:px-10 sm:py-14">
          <Crosshair className="absolute -bottom-[7px] -left-[5px]" />
          <Crosshair className="absolute -bottom-[7px] -right-[5px]" />
          <DemoShowcase />
        </section>

        {/* Zero-gap hairline-divided feature matrix */}
        <section id="features" className="relative border-b border-border">
          <Crosshair className="absolute -bottom-[7px] -left-[5px]" />
          <Crosshair className="absolute -bottom-[7px] -right-[5px]" />

          <div className="border-b border-border px-6 py-8 sm:px-10">
            <h2 className="text-xl font-semibold tracking-tight">Built for production App Router.</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Drop-in primitives that handle hydration, DPR scaling, tab throttling, and fallbacks.
            </p>
          </div>

          <div className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="bg-background p-6 sm:p-7">
                  <div className="mb-3 inline-flex size-8 items-center justify-center rounded-md border border-border bg-card text-foreground">
                    <Icon className="size-4" />
                  </div>
                  <h3 className="text-sm font-medium tracking-tight text-foreground">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-4 px-6 py-8 text-xs text-muted-foreground sm:px-10">
          <span className="font-mono">MIT License · next-webgpu</span>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/mmassia/next-webgpu"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-foreground"
            >
              GitHub
            </a>
            <a
              href="https://github.com/mmassia/next-webgpu#readme"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-foreground"
            >
              Documentation
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
