'use client';

import { useState } from 'react';

export function CopyLink({ url, message }: { url: string; message?: string }) {
  const [copied, setCopied] = useState(false);
  const text = message ? `${message} ${url}` : url;
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="input font-mono text-xs" />
        <button
          type="button"
          className="btn-primary shrink-0"
          onClick={async () => {
            try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* select manually */ }
          }}
        >{copied ? 'Copied' : 'Copy'}</button>
      </div>
      {message && (
        <div className="flex gap-2 text-sm">
          <a className="btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
          <a className="btn-ghost" href={`mailto:?subject=${encodeURIComponent('Your project progress link')}&body=${encodeURIComponent(text)}`}>Send by email</a>
        </div>
      )}
    </div>
  );
}
