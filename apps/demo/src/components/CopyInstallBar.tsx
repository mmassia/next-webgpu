'use client';

import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';

const COMMANDS = {
  npm: 'npm i next-webgpu',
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
      // Clipboard may be restricted in non-HTTPS contexts.
    }
  };

  return (
    <div className="inline-flex h-10 items-center rounded-md border border-border bg-card pl-2.5 pr-1 text-sm">
      <Terminal className="mr-2 size-3.5 text-muted-foreground" />
      <div className="mr-2 flex items-center gap-0.5 border-r border-border pr-2">
        {(Object.keys(COMMANDS) as Manager[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setManager(key)}
            className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[11px] transition-colors ${
              manager === key
                ? 'bg-secondary text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {key}
          </button>
        ))}
      </div>
      <code className="select-all pr-2 font-mono text-xs text-foreground">{command}</code>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleCopy}
        aria-label="Copy install command"
        className="h-7 w-7 text-muted-foreground hover:text-foreground"
      >
        {copied ? <Check className="size-3.5 text-foreground" /> : <Copy className="size-3.5" />}
      </Button>
    </div>
  );
}
