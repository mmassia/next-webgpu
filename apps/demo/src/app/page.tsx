import { CopyInstallBar } from '@/components/CopyInstallBar';
import { DemoShowcase } from '@/components/DemoShowcase';

const FEATURES = [
  {
    title: 'Zero SSR Crashes',
    desc: 'Defer all navigator.gpu access until client hydration. Drop directly into Next.js App Router pages without dynamic({ ssr: false }).',
  },
  {
    title: 'Auto Resize & Clamped DPR',
    desc: 'ResizeObserver tracks container dimensions automatically and clamps devicePixelRatio so 3x Retina displays never blow GPU memory.',
  },
  {
    title: 'Automatic device.lost Recovery',
    desc: 'Handles GPU resets and tab suspension cleanly with configurable auto-recovery and shared device pooling via <WebGPUProvider>.',
  },
  {
    title: 'Native .wgsl Imports',
    desc: 'Wrap next.config.ts with withWebGPU() to import .wgsl and .glsl files as typed strings in both Webpack and Turbopack.',
  },
  {
    title: 'First-Class Compute Shaders',
    desc: 'useComputeShader() compiles WGSL pipelines asynchronously with line-numbered error diagnostics, dispatch(), and readBuffer().',
  },
  {
    title: 'Graceful Fallbacks',
    desc: 'Render custom WebGL, canvas, or static fallback UI with typed reason codes (insecure-context, no-adapter, no-navigator-gpu).',
  },
];

export default function HomePage() {
  return (
    <div className="bg-grid relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-cyan-500/10 via-indigo-500/5 to-transparent" />

      <main className="relative mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        {/* Hero */}
        <header className="space-y-6 pb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-cyan-300">
            <span>v0.1</span>
            <span className="text-cyan-500/50">·</span>
            <span>Next.js App Router + WebGPU</span>
          </div>

          <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-6xl">
            WebGPU for Next.js,{' '}
            <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent">
              without the boilerplate.
            </span>
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            SSR-safe React hooks, a DPR-aware auto-resizing{' '}
            <code className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-sm text-cyan-200">
              &lt;WebGPUCanvas /&gt;
            </code>
            , automatic <code className="font-mono text-sm text-slate-200">device.lost</code>{' '}
            recovery, compute shader helpers, and a zero-config{' '}
            <code className="font-mono text-sm text-slate-200">.wgsl</code> loader for Webpack &amp;
            Turbopack.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <CopyInstallBar />
            <a
              href="https://github.com/maxmammia/next-webgpu"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800"
            >
              GitHub ↗
            </a>
          </div>
        </header>

        {/* Interactive Demos */}
        <DemoShowcase />

        {/* Feature Grid */}
        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => (
            <div
              key={feat.title}
              className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 backdrop-blur"
            >
              <h2 className="text-sm font-semibold text-white">{feat.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{feat.desc}</p>
            </div>
          ))}
        </section>

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-8 text-xs text-slate-500">
          <span>MIT Licensed · Built for Next.js 14/15 &amp; Vercel</span>
          <span className="font-mono">next-webgpu</span>
        </footer>
      </main>
    </div>
  );
}
