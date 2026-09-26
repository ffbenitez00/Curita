/* eslint-disable react-refresh/only-export-components */
import { Check, Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';

type CodeBlockRootProps = {
  children: ReactNode;
  className?: string;
};

type CodeBlockCopyButtonProps = {
  code: string;
  className?: string;
};

type CodeBlockCodeProps = {
  code: string;
  language?: string;
  className?: string;
};

function CodeBlockRoot({ children, className }: CodeBlockRootProps) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-border bg-primary-dark text-left ${className ?? ''}`}
    >
      {children}
    </div>
  );
}

function CodeBlockHeader({ children, className }: CodeBlockRootProps) {
  return (
    <div
      className={`flex items-center justify-between gap-2 border-b border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-primary-light ${className ?? ''}`}
    >
      {children}
    </div>
  );
}

function CodeBlockCopyButton({ code, className }: CodeBlockCopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!navigator.clipboard) {
      return;
    }

    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label="Copiar código"
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-primary-light transition-colors hover:bg-white/10 ${className ?? ''}`}
    >
      {copied ? (
        <Check className="size-3.5" aria-hidden="true" />
      ) : (
        <Copy className="size-3.5" aria-hidden="true" />
      )}
      {copied ? 'Copiado' : 'Copiar'}
    </button>
  );
}

function CodeBlockCode({ code, language, className }: CodeBlockCodeProps) {
  return (
    <pre
      className={`overflow-x-auto p-4 text-sm leading-relaxed ${className ?? ''}`}
    >
      <code data-language={language} className="font-mono text-primary-light">
        {code}
      </code>
    </pre>
  );
}

export const CodeBlock = Object.assign(CodeBlockRoot, {
  Header: CodeBlockHeader,
  CopyButton: CodeBlockCopyButton,
  Code: CodeBlockCode,
});
