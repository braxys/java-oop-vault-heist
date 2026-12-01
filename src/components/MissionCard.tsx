import { useState } from 'react';
import { ChevronDown, Lightbulb, Target } from 'lucide-react';
import { LayerSpec } from '../shared/layers';
import TargetClassPanel from './TargetClassPanel';

interface MissionCardProps {
  layer: LayerSpec;
  targetSource: string | null;
}

export default function MissionCard({ layer, targetSource }: MissionCardProps) {
  const [showHint, setShowHint] = useState(false);

  return (
    <section className="panel">
      <div className="panel-head">
        <span className="label-mono flex items-center gap-2">
          <Target className="h-3.5 w-3.5 text-vault-success" />
          Misi Aktif
        </span>
        <span className="tag border-vault-info/40 text-vault-info">
          TIER {layer.tier} · +{layer.reward} CR
        </span>
      </div>

      <div className="space-y-4 p-4">
        <div>
          <p className="label-mono mb-1 text-vault-success">Layer {layer.layer}</p>
          <h2 className="text-lg font-bold leading-tight tracking-[-0.02em] text-vault-text">
            {layer.title}
          </h2>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-vault-muted">
            Konsep: {layer.concept}
          </p>
        </div>

        <p className="text-[13px] leading-relaxed text-vault-text">{layer.mission}</p>

        <div className="border border-vault-line bg-vault-bg px-3 py-2">
          <p className="label-mono mb-1">Method signature</p>
          <code className="block break-words font-mono text-[11px] leading-relaxed text-vault-info">
            {layer.signature}
          </code>
        </div>

        <div className="border border-vault-line bg-vault-bg px-3 py-2">
          <p className="label-mono mb-1">Kriteria lolos</p>
          <p className="font-mono text-[11px] leading-relaxed text-vault-muted">{layer.validation}</p>
        </div>

        <TargetClassPanel source={targetSource} targetClass={layer.targetClass} />

        <button
          type="button"
          onClick={() => setShowHint((value) => !value)}
          className="btn-ghost w-full justify-between"
          aria-expanded={showHint}
        >
          <span className="flex items-center gap-2">
            <Lightbulb className="h-3.5 w-3.5 text-vault-warn" />
            {showHint ? 'Sembunyikan Petunjuk' : 'Lihat Petunjuk (Hint)'}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showHint ? 'rotate-180' : ''}`}
          />
        </button>

        {showHint && (
          <div className="animate-ticker-in border border-vault-warn/30 bg-vault-warn/5 px-3 py-2.5">
            <p className="font-mono text-[11px] leading-relaxed text-vault-warn">{layer.hint}</p>
          </div>
        )}
      </div>
    </section>
  );
}
