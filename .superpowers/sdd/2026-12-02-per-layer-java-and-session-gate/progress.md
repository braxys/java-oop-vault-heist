# SDD ledger — plan: docs/superpowers/plans/2026-12-02-per-layer-java-and-session-gate.md

Spec: docs/superpowers/specs/2026-12-02-per-layer-java-and-session-gate-design.md

Note: this project is not a git repository (`git rev-parse` fails). Commit steps are skipped; each task is verified by the commands in its brief instead. The ledger still records every task and every ruling.

Pre-flight: no shared interfaces (tasks are sequenced: models -> validator -> shared TS -> runner -> API -> UI -> tests -> docs).

## Task 1: Model files — DONE
- 6 files written in `engine/models/` (Buku, Akun, Pegawai, Notifikasi, Pembayaran, BisaCetak).
- `javac -encoding UTF-8 -d engine ...` exit 0; 6 `.class` landed in `engine/`; `engine/models/*.class` count 0.
- Probe `sandbox/Probe.java` compiled with `-cp engine` and printed `PBO Dasar|7|750|Budi - Dosen|Pesan Default`; sandbox deleted after.

## Task 2: Per-layer validator — DONE
- `engine/HeistValidator.java` rewritten: `java HeistValidator <N>`, loads `LayerN` via reflection, one fixed method per layer.
- `engine/VaultSystem.java` + `engine/HeistAgent.java` deleted; all stale `.class` removed.
- `scripts/test-layers.mjs` rewritten. Two bugs found in my own test: (a) it compiled only models, so `HeistValidator` was missing → added validator source to the build; (b) the "wrong" loop passed for the wrong reason (old CLI arity) → added a guard, plus 2 contract cases.
- Result: 7 PASS, 7 REJECTED with real reasons, class-name mismatch and wrong-signature messages verified, exit 0.
- Note: a `public class` in a mis-named file is rejected by javac before the validator runs; the validator message only appears for package-private mis-names. Runner must pre-check the public class name (Task 4).

## Task 3: Shared TS contract — DONE
- `src/shared/layerFiles.ts`: `LAYER_FILES`, `layerTemplate(layer)`, `LAYER_FILENAME(layer)`; 7 templates of 8-12 lines.
- `src/shared/layers.ts`: per-layer mission text + `targetModel`/`targetClass`; `STARTER_TEMPLATE` removed.
- `TOTAL_LAYERS` kept as the single source in `src/shared/types.ts`.

## Task 4: Runner — DONE
- `src/server/javaRunner.ts`: `validateSubmission({ playerId, layer, code })`. Wipes `sandbox/<playerId>/`, copies all `engine/models/*.java`, writes `LayerN.java`, compiles an explicit file list (never `*.java` to `execFile`), runs `HeistValidator N` with classpath `[workspace, engineDir]`.
- `extractPublicClassName` rejects a wrong `public class` name before javac (see Task 2 note).
- `ensureEngineCompiled` is two-stage (models, then validator). `removeSandbox(playerId)` added.
- `src/server/engineSources.ts` reads `engine/models/*.java` for `/api/layers`.

## Task 5: API gate — DONE
- `/api/layers` returns `{ layers, sources }`.
- `/api/submit` and `/api/sabotage` return 400 unless `timer.status === 'running'`, with a per-status message (idle / paused / ended).
- Submit keyed by `playerId`.

## Task 6-8: Frontend — DONE
- `session.ts`: `loadLayerCode`/`saveLayerCode`/`clearLayerCode` per layer.
- `tailwind.config.js`: `vault-*` tokens -> CSS variables; `styles.css`: dark + light palettes.
- `theme.ts` + `ThemeToggle.tsx`; pre-hydration theme script in `index.html`.
- `CodeEditor` takes `fileName`; `TargetClassPanel` + `WaitingRoom` created; `MissionCard` takes `targetSource`.
- `HeistPage`: per-layer drafts, `sources` from `/api/layers`, `gateOpen`, `WaitingRoom` when closed, auto-load `Layer(N+1)` after a pass.
- `ThemeToggle` mounted in lobby, workspace top bar, and projector. Lobby placeholders `RA_NAMA` / `HackerNAMA`.
- All hardcoded `zinc-*`/`cyan-*`/hex colors replaced with `vault-*` tokens.

## Task 9: Docs — DONE
- `LAYERS.md`, `ARCHITECTURE.md`, `AGENTS.md`, `README.md`, `SPEC.md` rewritten for the per-layer engine (no `VaultSystem`/`HeistAgent`/`crackLayer`).
- `scripts/build-engine.mjs` two-stage.

## Task 10: Test scripts — DONE
- `e2e-test.mjs`, `socket-test.mjs`, `ui-test.mjs`, `seed-demo.mjs`, `login-flow-test.mjs` updated to per-layer payloads (`LayerN`), `playerId` sandbox, new placeholders, and the gate.

## Verification findings (fixed, not papered over)
- `ui-test` was hitting the stale `dist/` production bundle (old 52-line `HeistAgent` template, no theme toggle, no gate) because it navigates to the backend URL, which serves `dist/`. Two fixes: (1) rebuilt `dist/`; (2) `ui-test.mjs` now navigates `resolveFrontend()` (Vite dev server), so it never depends on a production bundle again.
- Ordering gotcha found during the clean run: `express.static(distDir)` is registered **once at startup**, so starting the server while `dist/` is absent makes the backend serve no frontend at all (blank page, every UI assertion fails). Correct order is `build` -> start server -> run UI tests. Documented in `README.md`.
- Theme test assumed the initial theme was dark. Headless Chrome reports `prefers-color-scheme: light`, so the app correctly started light and the click flipped it to dark. The app was right; the assertion was wrong. It now asserts the toggle actually swaps the palette and that body/editor colors follow the active theme.
- Two stale Vault Heist servers (3002) and old Vite instances were left running by an earlier timed-out shell; both were killed before verification so results could not come from stale code. Port 3001 (PID 22088, another project) was never touched.

## Final verification (clean slate, correct order)
- Artifacts removed first: `sandbox/`, `.verify/`, `dist/`, `engine/**/*.class` (0 remaining).
- `npm run typecheck` exit 0.
- `node scripts/test-layers.mjs` exit 0 (7 PASS, 7 REJECTED, 2 contract cases).
- `npm run build` exit 0 (`dist/` created **before** server start).
- `node scripts/e2e-test.mjs` 58 pass / 0 fail.
- `node scripts/socket-test.mjs` 14 pass / 0 fail.
- `npm run seed:demo` + `node scripts/test:ui` 43 pass / 0 fail.
- `node scripts/login-flow-test.mjs` 15 pass / 0 fail.
- Cleaned up afterwards: `sandbox/`, `.verify/`, `dist/`, and all `.class` files removed; 0 vault_heist node processes left; port 3001 untouched.

