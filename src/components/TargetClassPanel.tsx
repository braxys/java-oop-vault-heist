import { FileCode2 } from 'lucide-react';

interface TargetClassPanelProps {
  source: string | null;
  targetClass: string;
}

export default function TargetClassPanel({ source, targetClass }: TargetClassPanelProps) {
  return (
    <div className="border border-vault-line bg-vault-bg">
      <div className="flex items-center gap-2 border-b border-vault-line px-3 py-2">
        <FileCode2 className="h-3.5 w-3.5 shrink-0 text-vault-info" />
        <span className="label-mono text-vault-info">Definisi Class Target</span>
        <span className="ml-auto truncate font-mono text-[10px] text-vault-muted">{targetClass}</span>
      </div>
      {source === null ? (
        <p className="px-3 py-2 font-mono text-[11px] text-vault-muted">Memuat definisi class…</p>
      ) : (
        <pre className="max-h-64 overflow-auto whitespace-pre px-3 py-2 font-mono text-[11px] leading-relaxed text-vault-text">
          {source}
        </pre>
      )}
    </div>
  );
}
