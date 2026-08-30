import path from 'node:path';

// Data files are organized as data/<raw|clean>/<source-site>/ at the REPO root.
//   raw   = exactly as downloaded from the source
//   clean = normalized/derived by our scripts
// This file lives at packages/pipeline/src/, so the repo root is three levels up.
export const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

export const SITES = {
  madlan: 'madlan',
  nadlan: 'nadlan.gov.il',
  datagov: 'data.gov.il',
} as const;

export const raw = (site: string, ...rest: string[]): string =>
  path.join(ROOT, 'data', 'raw', site, ...rest);

export const clean = (site: string, ...rest: string[]): string =>
  path.join(ROOT, 'data', 'clean', site, ...rest);
