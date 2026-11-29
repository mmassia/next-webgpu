import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'next-webgpu — SSR-Safe WebGPU Toolkit for Next.js',
  description:
    'Zero-dependency, SSR-safe WebGPU hooks, auto-resizing canvas, device.lost recovery, compute shader helpers, and .wgsl loader plugin for Next.js App Router.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} dark`}>
      <body className="min-h-screen bg-background text-foreground selection:bg-white selection:text-black">
        {children}
      </body>
    </html>
  );
}
