import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

interface ExpandableSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  triggerLabel?: string;
}

/**
 * Search icon button that smoothly expands into a focusable input field.
 * Supports Clear, Escape-to-close, and keyboard accessibility.
 */
export function ExpandableSearch({
  value,
  onChange,
  placeholder,
  ariaLabel,
  triggerLabel = 'Search',
}: ExpandableSearchProps) {
  const [expanded, setExpanded] = useState(() => value.trim().length > 0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (expanded) {
      const id = window.requestAnimationFrame(() => inputRef.current?.focus());
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [expanded]);

  const handleClose = () => {
    onChange('');
    setExpanded(false);
  };

  return (
    <div className="relative flex items-center">
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label={ariaLabel}
          className="group flex w-full items-center gap-2 rounded-lg border border-white/10 bg-[#04070e]/70 px-2.5 py-1.5 text-left text-xs text-slate-400 transition-all duration-200 hover:border-cyan-400/40 hover:bg-blue-500/[0.08] hover:text-cyan-200"
        >
          <Search className="h-3.5 w-3.5 text-sky-400 transition-transform duration-200 group-hover:scale-110" />
          <span className="truncate">{triggerLabel}</span>
        </button>
      ) : (
        <div className="ft-search-expand relative w-full">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-sky-400" />
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                handleClose();
              }
            }}
            onBlur={() => {
              if (!value.trim()) {
                setExpanded(false);
              }
            }}
            placeholder={placeholder}
            aria-label={ariaLabel}
            className="w-full rounded-lg border border-sky-400/55 bg-[#04070e]/90 py-1.5 pr-12 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:ring-1 focus:ring-sky-400/30 focus:outline-none"
          />
          <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
            {value && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="rounded p-0.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClose}
              aria-label="Close search"
              className="rounded px-1 py-0.5 font-mono text-[9px] text-slate-500 transition hover:bg-white/10 hover:text-slate-200"
            >
              ESC
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
