import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'next-webgpu — SSR-Safe WebGPU Toolkit for Next.js',
  description:
    'SSR-safe WebGPU hooks, auto-resizing canvas, device.lost recovery, compute shader helpers, and WGSL loader plugin for Next.js App Router.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#05070d] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200">
        {children}
      </body>
    </html>
  );
}
