import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Loader2, ShieldAlert, Terminal, TimerOff, Trophy } from 'lucide-react';
import { api } from '../lib/api';
import { loadLayerCode, loadSession, saveLayerCode, clearSession } from '../lib/session';
import { getSocket } from '../lib/socket';
import { useGameState } from '../lib/useGameState';
import { useNow } from '../lib/useNow';
import { computeRemainingMs } from '../lib/timer';
import { LAYER_BY_NUMBER, LAYERS } from '../shared/layers';
import { LAYER_FILENAME, layerTemplate } from '../shared/layerFiles';
import {
  ActiveEffect,
  AttackLog,
  PublicPlayer,
  SabotageType,
  SHOP_BY_TYPE,
  TOTAL_LAYERS,
} from '../shared/types';
import TopBar from '../components/TopBar';
import MissionCard from '../components/MissionCard';
import LayerList from '../components/LayerList';
import SabotageShop from '../components/SabotageShop';
import AttackFeed from '../components/AttackFeed';
import WaitingRoom from '../components/WaitingRoom';
import CodeEditor, { ResetCodeButton } from '../components/CodeEditor';

interface ConsoleLine {
  id: number;
  kind: 'info' | 'success' | 'error' | 'warn';
  text: string;
}

interface AttackBanner {
  id: number;
  attacker: string;
  label: string;
  type: SabotageType;
}

export default function HeistPage() {
  const navigate = useNavigate();
  const session = useMemo(() => loadSession(), []);
  const { state, self, connected, error: stateError, setState, receivedAt } = useGameState({
    playerId: session?.playerId,
  });
  const now = useNow(250);

  const [codes, setCodes] = useState<Record<number, string>>({});
  const [sources, setSources] = useState<Record<string, string> | null>(null);
  const [running, setRunning] = useState(false);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [shopMessage, setShopMessage] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  const [shopBusy, setShopBusy] = useState(false);
  const [banners, setBanners] = useState<AttackBanner[]>([]);
  const [finished, setFinished] = useState(false);
  const bannerIdRef = useRef(0);
  const consoleIdRef = useRef(0);
  const consoleEndRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef('');

  const currentLayerNumber = self ? Math.min(self.currentLayer, TOTAL_LAYERS) : 1;
  const currentLayer = LAYER_BY_NUMBER[currentLayerNumber] ?? LAYERS[0];
  const code = codes[currentLayerNumber] ?? '';

  codeRef.current = code;

  useEffect(() => {
    if (!session) navigate('/', { replace: true });
  }, [session, navigate]);

  // Template awal per layer: draft tersimpan kalau ada, kalau tidak pakai template.
  useEffect(() => {
    if (!session) return;
    setCodes((current) => {
      if (current[currentLayerNumber] !== undefined) return current;
      return {
        ...current,
        [currentLayerNumber]:
          loadLayerCode(session.className, currentLayerNumber) ?? layerTemplate(currentLayerNumber),
      };
    });
  }, [session, currentLayerNumber]);

  useEffect(() => {
    if (!session || codes[currentLayerNumber] === undefined) return;
    saveLayerCode(session.className, currentLayerNumber, codes[currentLayerNumber]);
  }, [codes, currentLayerNumber, session]);

  // Source model pendukung untuk panel "Definisi Class Target".
  useEffect(() => {
    let cancelled = false;
    api
      .layers()
      .then((payload) => {
        if (!cancelled) setSources(payload.sources);
      })
      .catch(() => {
        if (!cancelled) setSources({});
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ block: 'end' });
  }, [consoleLines]);

  // Socket: efek sabotase masuk
  useEffect(() => {
    const socket = getSocket();

    const pushBanner = (attacker: string, type: SabotageType) => {
      bannerIdRef.current += 1;
      const id = bannerIdRef.current;
      const label =
        type === 'BLUR'
          ? '⚠️ VISUAL JAMMED'
          : type === 'FLIP'
            ? '🔄 EDITOR DIBALIK'
            : type === 'FREEZE'
              ? '❄️ INPUT DIBEKUKAN'
              : '💉 EDITOR DISUNTIK BUG';
      setBanners((current) => [...current, { id, attacker, label, type }]);
      window.setTimeout(() => {
        setBanners((current) => current.filter((banner) => banner.id !== id));
      }, 4500);
    };

    const onApplied = (payload: { log: AttackLog; targetId: string; targetName: string }) => {
      if (payload.targetId !== session?.playerId) return;
      pushBanner(payload.log.attacker, payload.log.type);
    };

    const onInject = ({ attackerName }: { attackerName: string }) => {
      // Visual & teks editor diterapkan lewat pendingInjection pada snapshot state,
      // sehingga jalur socket dan polling berperilaku identik.
      pushBanner(attackerName, 'INJECT_BUG');
    };

    const onBlocked = ({ attackerName, type }: { attackerName: string; type: SabotageType }) => {
      appendConsole('success', `🛡 Firewall Shield memblokir ${SHOP_BY_TYPE[type]?.name ?? type} dari ${attackerName}.`);
    };

    socket.on('sabotage:applied', onApplied);
    socket.on('sabotage:inject', onInject);
    socket.on('sabotage:blocked', onBlocked);

    return () => {
      socket.off('sabotage:applied', onApplied);
      socket.off('sabotage:inject', onInject);
      socket.off('sabotage:blocked', onBlocked);
    };
  }, [session?.playerId]);

  useEffect(() => {
    if (!session) return;
    appendConsole('info', `Workspace siap: sandbox/${session.className}/ · ${LAYER_FILENAME(1)}`);
    appendConsole('info', 'Modal awal 60 CR. Selesaikan Layer 1 untuk membuka hadiah.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.playerId]);

  useEffect(() => {
    if (self && self.finishedAt !== null) setFinished(true);
  }, [self?.finishedAt, self]);

  // INJECT_BUG: terapkan dari snapshot state (idempoten, aman untuk socket & polling)
  const consumedInjectionRef = useRef<string | null>(null);
  useEffect(() => {
    const injection = self?.pendingInjection;
    if (!self || !injection) return;
    if (consumedInjectionRef.current === injection.id) return;
    consumedInjectionRef.current = injection.id;

    const attacker = injection.attackerName;
    const text = `// HACKED BY ${attacker.toUpperCase()} — [SABOTASE DARI ${attacker.toUpperCase()}] Sistem diretas!`;
    setCodes((current) => ({
      ...current,
      [currentLayerNumber]: injectBug(current[currentLayerNumber] ?? '', text),
    }));
    appendConsole('warn', `⚠️ ${attacker} menyuntikkan bug ke editor kamu.`);
    api.ackInjection(self.id, injection.id).catch(() => {
      /* ack bersifat best-effort; guard id mencegah duplikasi di klien */
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [self?.pendingInjection?.id]);

  const activeEffects = useMemo<ActiveEffect[]>(() => {
    if (!self) return [];
    return self.activeEffects.filter((effect) => effect.expiresAt > now);
  }, [self, now]);

  const blurEffect = activeEffects.find((effect) => effect.type === 'BLUR');
  const flipEffect = activeEffects.find((effect) => effect.type === 'FLIP');
  const freezeEffect = activeEffects.find((effect) => effect.type === 'FREEZE');
  const underAttack = activeEffects.length > 0;

  const remainingMs = computeRemainingMs(state?.timer, receivedAt, now);
  const timerStatus = state?.timer.status ?? 'idle';
  const gameEnded = timerStatus === 'ended';
  const gateOpen = timerStatus === 'running';
  const vaultBreached = Boolean(self && self.finishedAt !== null);

  function appendConsole(kind: ConsoleLine['kind'], text: string) {
    consoleIdRef.current += 1;
    const id = consoleIdRef.current;
    setConsoleLines((current) => [...current.slice(-80), { id, kind, text }]);
  }

  const runLayer = async () => {
    if (!self || running) return;
    if (!gateOpen) {
      appendConsole('error', '⛔ Sesi belum berjalan. Tunggu asisten praktikum memulai timer.');
      return;
    }
    setRunning(true);
    appendConsole(
      'info',
      `> javac *.java && java HeistValidator ${currentLayerNumber}   (${LAYER_FILENAME(currentLayerNumber)})`,
    );

    try {
      const result = await api.submit(self.id, currentLayerNumber, codeRef.current);
      if (result.success) {
        appendConsole('success', `✓ ${result.message}`);
        if (result.rewarded) appendConsole('info', `+${result.rewarded} CR ditambahkan ke saldo.`);
        if (result.player) {
          setState((previous) =>
            previous
              ? {
                  ...previous,
                  players: previous.players.map((player) =>
                    player.id === result.player!.id ? result.player! : player,
                  ),
                }
              : previous,
          );
        }
        if (currentLayerNumber === TOTAL_LAYERS) {
          setFinished(true);
          appendConsole('success', '🏆 VAULT BREACHED — seluruh 7 layer berhasil ditembus!');
        } else {
          // Layer N lolos: buka berkas berikutnya, pakai draft kalau sudah ada.
          const nextLayer = currentLayerNumber + 1;
          setCodes((current) => ({
            ...current,
            [nextLayer]:
              current[nextLayer] ?? loadLayerCode(session?.className ?? '', nextLayer) ?? layerTemplate(nextLayer),
          }));
          appendConsole('info', `📂 ${LAYER_FILENAME(nextLayer)} dimuat ke editor.`);
        }
      } else {
        appendConsole('error', result.message);
      }
    } catch (err) {
      appendConsole('error', (err as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const buySabotage = async (type: SabotageType, targetId: string | null) => {
    if (!self) return;
    setShopBusy(true);
    setShopMessage(null);
    setShopError(null);
    try {
      const result = await api.sabotage(self.id, targetId, type);
      setShopMessage(result.message);
      if (result.player) {
        setState((previous) =>
          previous
            ? {
                ...previous,
                players: previous.players.map((player) =>
                  player.id === result.player!.id ? result.player! : player,
                ),
              }
            : previous,
        );
      }
    } catch (err) {
      setShopError((err as Error).message);
    } finally {
      setShopBusy(false);
    }
  };

  const resetCode = () => {
    if (!session) return;
    // Reset hanya layer aktif; efek penyimpanan akan menimpa draft di localStorage.
    setCodes((current) => ({ ...current, [currentLayerNumber]: layerTemplate(currentLayerNumber) }));
    appendConsole('warn', `${LAYER_FILENAME(currentLayerNumber)} dikembalikan ke template awal.`);
  };

  if (!session) return null;

  if (!self && !state) {
    return (
      <main className="flex min-h-full items-center justify-center bg-vault-bg px-6">
        <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-vault-muted">
          <Loader2 className="h-4 w-4 animate-spin text-vault-success" />
          Menghubungkan ke vault…
        </div>
      </main>
    );
  }

  if (!self && state) {
    return (
      <main className="flex min-h-full items-center justify-center bg-vault-bg px-6">
        <div className="panel max-w-md p-6 text-center">
          <AlertTriangle className="mx-auto mb-3 h-6 w-6 text-vault-warn" />
          <h1 className="text-sm font-bold text-vault-text">Sesi tidak ditemukan di server</h1>
          <p className="mt-2 text-xs leading-relaxed text-vault-muted">
            Server mungkin baru di-reset oleh asprak. Silakan registrasi ulang untuk melanjutkan.
          </p>
          <button
            type="button"
            className="btn-primary mt-4 w-full"
            onClick={() => {
              clearSession();
              navigate('/', { replace: true });
            }}
          >
            Kembali ke Lobby
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-screen overflow-hidden bg-vault-bg">
      <div className="pointer-events-none fixed inset-0 grid-lines opacity-20" />

      <div className="relative mx-auto flex h-full max-w-[1600px] flex-col gap-2 p-2 lg:p-3">
        {self && (
          <TopBar
            self={self}
            remainingMs={remainingMs}
            timerStatus={timerStatus}
            underAttack={underAttack}
            connected={connected}
          />
        )}

        <AnimatePresence>
          {banners.map((banner) => (
            <motion.div
              key={banner.id}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center justify-between gap-3 border border-vault-danger/60 bg-vault-danger/15 px-4 py-2"
            >
              <span className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-vault-danger">
                <ShieldAlert className="h-3.5 w-3.5" />
                {banner.label} BY {banner.attacker.toUpperCase()}
              </span>
              <span className="label-mono text-vault-danger/80">{banner.type}</span>
            </motion.div>
          ))}
        </AnimatePresence>

        {gameEnded && (
          <div className="flex items-center gap-2 border border-vault-warn/50 bg-vault-warn/10 px-4 py-2">
            <TimerOff className="h-3.5 w-3.5 text-vault-warn" />
            <span className="font-mono text-[11px] uppercase tracking-wider text-vault-warn">
              Waktu habis — submit dinonaktifkan sampai asprak mereset timer.
            </span>
          </div>
        )}

        {stateError && (
          <div className="border border-vault-danger/40 bg-vault-danger/10 px-3 py-1.5 font-mono text-[10px] text-vault-danger">
            {stateError}
          </div>
        )}

        {self && !gateOpen && (
          <WaitingRoom
            status={timerStatus}
            playerName={self.name}
            className={session.className}
          />
        )}

        {self && gateOpen && (
          <div className="grid min-h-0 flex-1 gap-2 overflow-hidden lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]">
            <aside className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-0.5">
              {vaultBreached ? (
                <BreachedCard self={self} />
              ) : (
                <MissionCard
                  layer={currentLayer}
                  targetSource={sources ? (sources[currentLayer.targetModel] ?? null) : null}
                />
              )}
              <LayerList currentLayer={self.currentLayer} />
              <SabotageShop
                self={self}
                players={state?.players ?? []}
                onBuy={buySabotage}
                busy={shopBusy}
                message={shopMessage}
                error={shopError}
              />
              <AttackFeed logs={state?.attackLogs ?? []} selfName={self.name} now={now} />
            </aside>

            <div className="flex min-h-0 flex-col gap-2">
              <CodeEditor
                code={code}
                fileName={LAYER_FILENAME(currentLayerNumber)}
                onChange={(value) =>
                  setCodes((current) => ({ ...current, [currentLayerNumber]: value }))
                }
                onRun={runLayer}
                running={running}
                disabled={vaultBreached || gameEnded}
                frozen={Boolean(freezeEffect)}
                freezeRemainingMs={freezeEffect ? freezeEffect.expiresAt - now : 0}
                blurActive={Boolean(blurEffect)}
                flipActive={Boolean(flipEffect)}
                layer={currentLayerNumber}
                totalLayers={TOTAL_LAYERS}
                canRun={!vaultBreached && !gameEnded}
                runLabel={vaultBreached ? 'Vault Breached' : undefined}
              />

              <ConsolePanel
                lines={consoleLines}
                endRef={consoleEndRef}
                onClear={() => setConsoleLines([])}
                footer={
                  <div className="flex items-center justify-between">
                    <ResetCodeButton onReset={resetCode} />
                    <span className="label-mono">
                      {connected ? 'socket live' : 'polling mode'}
                    </span>
                  </div>
                }
              />
            </div>
          </div>
        )}

        {finished && self && (
          <div className="border border-vault-success/50 bg-vault-success/10 px-4 py-2 text-center">
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-vault-success">
              🏆 Vault breached · menunggu peserta lain · lihat projector untuk klasemen
            </span>
          </div>
        )}
      </div>
    </main>
  );
}

function injectBug(source: string, injection: string): string {
  const lines = source.split('\n');
  const min = 1;
  const max = Math.max(min, lines.length - 1);
  const insertAt = min + Math.floor(Math.random() * (max - min + 1));
  lines.splice(insertAt, 0, injection);
  const targetIndex = Math.min(lines.length - 1, insertAt + 1);
  const target = lines[targetIndex] ?? '';
  const semicolonAt = Math.floor(Math.random() * (target.length + 1));
  lines[targetIndex] = `${target.slice(0, semicolonAt)};${target.slice(semicolonAt)}`;
  return lines.join('\n');
}

function ConsolePanel({
  lines,
  endRef,
  onClear,
  footer,
}: {
  lines: ConsoleLine[];
  endRef: React.RefObject<HTMLDivElement | null>;
  onClear: () => void;
  footer: React.ReactNode;
}) {
  const colors: Record<ConsoleLine['kind'], string> = {
    info: 'text-vault-muted',
    success: 'text-vault-success',
    error: 'text-vault-danger',
    warn: 'text-vault-warn',
  };

  return (
    <section className="panel flex h-44 shrink-0 flex-col">
      <div className="panel-head py-2">
        <span className="label-mono flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-vault-success" />
          Console Output
        </span>
        <button type="button" onClick={onClear} className="label-mono hover:text-vault-text">
          clear
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {lines.length === 0 ? (
          <p className="font-mono text-[11px] text-vault-muted">Menunggu eksekusi…</p>
        ) : (
          lines.map((line) => (
            <pre
              key={line.id}
              className={`whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed ${colors[line.kind]}`}
            >
              {line.text}
            </pre>
          ))
        )}
        <div ref={endRef} />
      </div>
      <div className="border-t border-vault-line px-3 py-1.5">{footer}</div>
    </section>
  );
}

function BreachedCard({ self }: { self: PublicPlayer }) {
  const finish = self.finishedAt
    ? new Date(self.finishedAt).toLocaleTimeString('id-ID', { hour12: false })
    : '—';
  return (
    <section className="panel border-vault-success/40">
      <div className="panel-head">
        <span className="label-mono flex items-center gap-2 text-vault-success">
          <Trophy className="h-3.5 w-3.5" />
          Vault Breached
        </span>
        <span className="tag border-vault-success/40 text-vault-success">7/7</span>
      </div>
      <div className="space-y-3 p-4">
        <p className="text-sm font-bold text-vault-text">Semua lapisan berhasil ditembus.</p>
        <p className="text-[12px] leading-relaxed text-vault-muted">
          Kamu masih bisa membeli sabotase untuk mengganggu peserta lain. Pantau klasemen di layar
          proyektor.
        </p>
        <div className="flex items-center justify-between border border-vault-line bg-vault-bg px-3 py-2">
          <span className="label-mono">Status</span>
          <span className="font-mono text-[11px] text-vault-success">FINISHED {finish}</span>
        </div>
      </div>
    </section>
  );
}
