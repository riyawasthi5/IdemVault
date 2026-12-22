import { useCallback, useRef, useState } from 'react';
import toast from 'react-hot-toast';

export function useCopyToClipboard(resetDelayMs = 2000) {
  const [copiedKey, setCopiedKey] = useState(null);
  const timerRef = useRef(null);

  const copy = useCallback(
    async (text, label = 'Copied to clipboard', key = 'default') => {
      if (!text) return false;
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(String(text));
        } else {
          const el = document.createElement('textarea');
          el.value = String(text);
          el.setAttribute('readonly', '');
          el.style.position = 'fixed';
          el.style.opacity = '0';
          document.body.appendChild(el);
          el.select();
          document.execCommand('copy');
          document.body.removeChild(el);
        }
        setCopiedKey(key);
        toast.success(label);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setCopiedKey(null), resetDelayMs);
        return true;
      } catch {
        toast.error('Unable to copy to clipboard');
        return false;
      }
    },
    [resetDelayMs]
  );

  return { copy, copiedKey };
}
