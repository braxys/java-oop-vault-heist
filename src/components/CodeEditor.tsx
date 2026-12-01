import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Play, RotateCcw, ShieldAlert, Snowflake } from 'lucide-react';

interface CodeEditorProps {
  code: string;
  fileName: string;
  onChange: (value: string) => void;
  onRun: () => void;
  running: boolean;
  disabled: boolean;
  frozen: boolean;
  freezeRemainingMs: number;
  blurActive: boolean;
  flipActive: boolean;
  layer: number;
  totalLayers: number;
  canRun: boolean;
  runLabel?: string;
}

export default function CodeEditor({
  code,
  fileName,
  onChange,
  onRun,
  running,
  disabled,
  frozen,
  freezeRemainingMs,
  blurActive,
  flipActive,
  layer,
  totalLayers,
  canRun,
  runLabel,
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const [cursorLine, setCursorLine] = useState(1);

  const lineCount = useMemo(() => code.split('\n').length, [code]);
  const lineNumbers = useMemo(
    () => Array.from({ length: lineCount }, (_, index) => index + 1),
    [lineCount],
  );

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    const gutter = gutterRef.current;
    if (!textarea || !gutter) return;
    const sync = () => {
      gutter.scrollTop = textarea.scrollTop;
    };
    textarea.addEventListener('scroll', sync);
    return () => textarea.removeEventListener('scroll', sync);
  }, []);

  const updateCursorLine = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const before = textarea.value.slice(0, textarea.selectionStart);
    setCursorLine(before.split('\n').length);
  };

  const insertTab = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      const textarea = event.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const next = `${code.slice(0, start)}    ${code.slice(end)}`;
      onChange(next);
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 4;
      });
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      if (canRun && !running && !frozen) onRun();
    }
  };

  const editorBlock = (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-vault-editor">
      <div
        ref={gutterRef}
        className="select-none overflow-hidden border-r border-vault-line bg-vault-elevated/60 py-3 text-right"
        aria-hidden
      >
        {lineNumbers.map((line) => (
          <div
            key={line}
            className={`px-3 font-mono text-[12px] leading-[22px] tabular-nums ${
              line === cursorLine ? 'bg-vault-info/10 text-vault-info' : 'text-vault-gutter'
            }`}
          >
            {line}
          </div>
        ))}
      </div>

      <textarea
        ref={textareaRef}
        value={code}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={insertTab}
        onClick={updateCursorLine}
        onKeyUp={updateCursorLine}
        onScroll={updateCursorLine}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        disabled={frozen || disabled}
        aria-label="Java code editor"
        className="h-full min-h-[320px] flex-1 resize-none overflow-auto bg-transparent px-3 py-3 font-mono text-[12px] leading-[22px] text-vault-editor-text caret-vault-success outline-none disabled:cursor-not-allowed"
      />

      {frozen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-vault-elevated/80 backdrop-blur-[1px]">
          <Snowflake className="h-7 w-7 text-vault-info" />
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-vault-info">
            INPUT FROZEN
          </p>
          <p className="font-mono text-3xl font-bold tabular-nums text-vault-text">
            {(freezeRemainingMs / 1000).toFixed(1)}s
          </p>
        </div>
      )}

      {blurActive && (
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-2 border border-vault-danger/60 bg-vault-bg/90 px-2 py-1">
          <AlertTriangle className="h-3 w-3 text-vault-danger" />
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-vault-danger">
            VISUAL JAMMED
          </span>
        </div>
      )}
    </div>
  );

  return (
    <section className="panel flex min-h-0 flex-1 flex-col">
      <div className="panel-head">
        <div className="flex items-center gap-2">
          <span className="flex gap-1.5">
            <span className="h-2 w-2 rounded-full bg-vault-danger/70" />
            <span className="h-2 w-2 rounded-full bg-vault-warn/70" />
            <span className="h-2 w-2 rounded-full bg-vault-success/70" />
          </span>
          <span className="label-mono ml-1 font-semibold text-vault-text">{fileName}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="tag border-vault-line text-vault-muted">
            LAYER {Math.min(layer, totalLayers)} / {totalLayers}
          </span>
          <button
            type="button"
            onClick={onRun}
            disabled={!canRun || running || frozen || disabled}
            className="btn-primary px-3 py-1.5 text-[11px]"
          >
            {running ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                Compiling…
              </>
            ) : frozen ? (
              <>
                <Snowflake className="h-3 w-3" />
                Frozen
              </>
            ) : (
              <>
                <Play className="h-3 w-3" />
                {runLabel ?? `Run & Crack Layer ${Math.min(layer, totalLayers)}`}
              </>
            )}
          </button>
        </div>
      </div>

      <div
        className={`flex min-h-0 flex-1 transition-all duration-300 ${
          blurActive ? 'blur-[5px]' : 'blur-0'
        } ${flipActive ? 'rotate-180' : 'rotate-0'}`}
        style={{ transformOrigin: 'center center' }}
      >
        {editorBlock}
      </div>

      <div className="flex items-center justify-between border-t border-vault-line px-3 py-1.5">
        <span className="label-mono flex items-center gap-1.5">
          <ShieldAlert className="h-3 w-3" />
          Ctrl + Enter untuk run
        </span>
        <span className="label-mono">
          Ln {cursorLine}, Col 1 · {lineCount} baris
        </span>
      </div>
    </section>
  );
}

export function ResetCodeButton({ onReset }: { onReset: () => void }) {
  return (
    <button type="button" onClick={onReset} className="btn-ghost px-2 py-1 text-[10px]">
      <RotateCcw className="h-3 w-3" />
      Reset template
    </button>
  );
}
