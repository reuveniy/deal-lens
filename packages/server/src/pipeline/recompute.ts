import { spawn } from 'node:child_process';

import type { RecomputeStatus, SourceId } from '@deallens/shared';
import { z } from 'zod';
import { REPO_ROOT, config } from '../config.ts';
import { type StoreHolder, loadStore } from '../engine/store.ts';
import { dealsLoaded, recomputeRuns, storeSwapTimestamp } from '../metrics/index.ts';
import { JsonState } from '../state/jsonState.ts';

const StatusSchema = z.object({
  state: z.enum(['idle', 'running', 'ok', 'failed']),
  phase: z.enum(['downloading', 'recomputing']).nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  error: z.string().nullable(),
  trigger: z.string().nullable(),
});

// Which pipeline steps a source update requires, in order. These only refresh
// RAW files on disk — every cleanup/transform happens in memory when the store
// reloads at the end of the run (spec: raw on the filesystem, transforms in
// memory only). A 'deals' update runs the headless-Chrome fetcher, which with
// no arguments captures the most-populous settlement that has no deals file
// yet (anonymous limit ~1000 deals per settlement).
const STEPS: Record<SourceId, string[][]> = {
  deals: [['fetch-deals']],
  madlan: [], // fixed challenge input — an "update" is just an in-memory reload
  settlements: [['settlements', '--refresh']],
  population: [['download-yeshuvim'], ['settlements', '--refresh']],
};

// The browser fetch legitimately takes minutes; anything past this is a hang.
const STEP_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * Source update → full pipeline recompute → atomic in-memory swap.
 * Single-flight: one recompute at a time. On any failure the previous store
 * keeps serving and the error is surfaced to /admin.
 */
/** Minimal logger surface (matches Fastify's app.log / pino). */
export interface RecomputeLogger {
  info(obj: object, msg: string): void;
  error(obj: object, msg: string): void;
}

const noopLogger: RecomputeLogger = { info: () => {}, error: () => {} };

export class Recomputer {
  private readonly state: JsonState<typeof StatusSchema>;
  private status: RecomputeStatus;
  private running: Promise<void> | null = null;
  private readonly log: RecomputeLogger;

  constructor(
    private readonly holder: StoreHolder,
    logger?: RecomputeLogger,
  ) {
    this.log = logger ?? noopLogger;
    this.state = new JsonState(config.stateDir, 'recompute', StatusSchema, {
      state: 'idle',
      phase: null,
      startedAt: null,
      finishedAt: null,
      error: null,
      trigger: null,
    });
    const loaded = this.state.load();
    // A 'running' state from a previous process means we crashed mid-run.
    this.status =
      loaded.state === 'running'
        ? { ...loaded, state: 'failed', phase: null, error: 'interrupted by restart' }
        : loaded;
  }

  getStatus(): RecomputeStatus {
    return this.status;
  }

  /** Kick off a recompute for one source; rejects if one is already running. */
  trigger(source: SourceId): { started: boolean } {
    if (this.running) {
      this.log.info({ source }, 'recompute rejected — another run is in progress');
      return { started: false };
    }
    this.log.info({ source, steps: STEPS[source].map((s) => s[0]) }, 'recompute started');
    this.setStatus({
      state: 'running',
      phase: STEPS[source].length > 0 ? 'downloading' : 'recomputing',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      error: null,
      trigger: source,
    });
    this.running = this.run(source)
      .then(() => {
        this.setStatus({
          ...this.status,
          state: 'ok',
          phase: null,
          finishedAt: new Date().toISOString(),
        });
        recomputeRuns.inc({ outcome: 'ok' });
        this.log.info({ source }, 'recompute finished ok');
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        this.setStatus({
          ...this.status,
          state: 'failed',
          phase: null,
          finishedAt: new Date().toISOString(),
          error: message,
        });
        recomputeRuns.inc({ outcome: 'failed' });
        this.log.error({ source, err: message }, 'recompute FAILED — previous store keeps serving');
      })
      .finally(() => {
        this.running = null;
      });
    return { started: true };
  }

  reloadStore(): void {
    const before = this.holder.get().deals.length;
    const { store, files, dropped } = loadStore(config.dataDir);
    this.holder.swap(store);
    dealsLoaded.set(store.deals.length);
    storeSwapTimestamp.set(Date.now() / 1000);
    this.log.info(
      { dealsBefore: before, dealsAfter: store.deals.length, files: files.length, dropped },
      'store swapped',
    );
  }

  private async run(source: SourceId): Promise<void> {
    // Phase 1: raw downloads only. The recompute is NOT triggered until every
    // download step has completed successfully.
    for (const args of STEPS[source]) {
      const started = Date.now();
      const scriptName = args[0] as string;
      this.log.info({ step: scriptName }, 'pipeline step started');
      const output = await runPipelineScript(args);
      this.log.info(
        { step: scriptName, ms: Date.now() - started, output: output.slice(-800) },
        'pipeline step finished',
      );
    }
    // Phase 2: downloads done — now trigger the in-memory recompute.
    this.setStatus({ ...this.status, phase: 'recomputing' });
    this.log.info({ source }, 'downloads complete — recompute triggered');
    // Build the fresh store fully BEFORE swapping — the atomic-swap guarantee.
    this.reloadStore();
  }

  private setStatus(status: RecomputeStatus): void {
    this.status = status;
    this.state.save(status);
  }
}

/** Run one pipeline script; resolves with its combined stdout+stderr output. */
function runPipelineScript(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const [script, ...rest] = args as [string, ...string[]];
    const child = spawn('npm', ['run', script, '-w', '@deallens/pipeline', '--', ...rest], {
      cwd: REPO_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });
    let output = '';
    child.stdout?.on('data', (d: Buffer) => {
      output += d.toString();
    });
    child.stderr?.on('data', (d: Buffer) => {
      output += d.toString();
    });
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, STEP_TIMEOUT_MS);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve(output);
      else if (signal === 'SIGKILL')
        reject(new Error(`pipeline step "${script}" timed out after ${STEP_TIMEOUT_MS / 60000}m`));
      else reject(new Error(`pipeline step "${script}" exited ${code}: ${output.slice(-500)}`));
    });
  });
}
