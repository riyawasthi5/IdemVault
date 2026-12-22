import { Check, Copy } from 'lucide-react';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';

export default function CopyButton({
  value,
  label = 'Copied to clipboard',
  buttonText,
  className = '',
  size = 'sm',
}) {
  const { copy, copiedKey } = useCopyToClipboard();
  const isCopied = copiedKey === 'btn';

  const sizeClass =
    size === 'xs'
      ? 'h-7 px-2 text-xs'
      : size === 'md'
        ? 'h-9 px-3 text-sm'
        : 'h-8 px-2.5 text-xs';

  return (
    <button
      type="button"
      onClick={() => copy(value, label, 'btn')}
      disabled={!value}
      aria-label={label === 'Copied to clipboard' ? 'Copy to clipboard' : `Copy ${label}`}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-obsidian-850/90 font-medium text-slate-300 transition-colors hover:border-slate-600 hover:bg-obsidian-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:cursor-not-allowed disabled:opacity-40 ${sizeClass} ${className}`}
    >
      {isCopied ? (
        <Check className="h-3.5 w-3.5 text-emerald-400" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {buttonText ? <span>{isCopied ? 'Copied' : buttonText}</span> : null}
    </button>
  );
}
