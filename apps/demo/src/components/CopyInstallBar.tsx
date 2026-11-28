'use client';

import { useState } from 'react';

const COMMANDS = {
  npm: 'npm install next-webgpu',
  pnpm: 'pnpm add next-webgpu',
  yarn: 'yarn add next-webgpu',
} as const;

type Manager = keyof typeof COMMANDS;

export function CopyInstallBar() {
  const [manager, setManager] = useState<Manager>('npm');
  const [copied, setCopied] = useState(false);

  const command = COMMANDS[manager];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <div className="inline-flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="inline-flex items-center rounded-xl border border-slate-800 bg-slate-900/80 p-1 shadow-lg backdrop-blur">
        {(Object.keys(COMMANDS) as Manager[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setManager(key)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              manager === key
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {key}
          </button>
        ))}
        <code className="px-3 font-mono text-sm text-slate-200">{command}</code>
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-lg bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/25"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
