import { Check, ChevronRight, Lock } from 'lucide-react';
import { LAYERS } from '../shared/layers';
import { TOTAL_LAYERS } from '../shared/types';

export default function LayerList({ currentLayer }: { currentLayer: number }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <span className="label-mono">Progres Layer</span>
        <span className="font-mono text-[11px] tabular-nums text-vault-muted">
          {Math.min(currentLayer - 1, TOTAL_LAYERS)}/{TOTAL_LAYERS}
        </span>
      </div>
      <ul className="divide-y divide-vault-line">
        {LAYERS.map((layer) => {
          const done = currentLayer > layer.layer;
          const active = currentLayer === layer.layer;
          return (
            <li
              key={layer.layer}
              className={`flex items-center gap-3 px-3 py-2 ${
                active ? 'bg-vault-elevated' : ''
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-[10px] ${
                  done
                    ? 'border-vault-success/50 bg-vault-success/10 text-vault-success'
                    : active
                      ? 'border-vault-info/50 bg-vault-info/10 text-vault-info'
                      : 'border-vault-line text-vault-muted/70'
                }`}
              >
                {done ? <Check className="h-3 w-3" /> : active ? <ChevronRight className="h-3 w-3" /> : <Lock className="h-2.5 w-2.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate font-mono text-[11px] ${
                    done ? 'text-vault-muted line-through decoration-vault-success/40' : active ? 'text-vault-text' : 'text-vault-muted/70'
                  }`}
                >
                  L{layer.layer} · {layer.concept}
                </p>
              </div>
              <span className={`font-mono text-[10px] tabular-nums ${done ? 'text-vault-success' : 'text-vault-muted/70'}`}>
                +{layer.reward}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
