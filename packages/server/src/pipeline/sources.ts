import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { SourceInfo } from '@deallens/shared';
import { config } from '../config.ts';

function countCsvRows(file: string): number {
  try {
    const text = readFileSync(file, 'utf8');
    let lines = 0;
    for (let i = 0; i < text.length; i++) if (text[i] === '\n') lines++;
    return Math.max(0, lines - 1); // minus header
  } catch {
    return 0;
  }
}

function countJsonArray(file: string, key?: string): number {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    const arr =
      key && data && typeof data === 'object' ? (data as Record<string, unknown>)[key] : data;
    return Array.isArray(arr) ? arr.length : 0;
  } catch {
    return 0;
  }
}

function newestMtime(files: string[]): string | null {
  let newest = 0;
  for (const f of files) {
    try {
      newest = Math.max(newest, statSync(f).mtimeMs);
    } catch {
      // missing file — skip
    }
  }
  return newest > 0 ? new Date(newest).toISOString() : null;
}

/** Inventory of the source datasets shown (and updatable) in /admin. */
export function listSources(): SourceInfo[] {
  const raw = path.join(config.dataDir, 'raw');
  const nadlanDir = path.join(raw, 'nadlan.gov.il');
  const datagovDir = path.join(raw, 'data.gov.il');

  let dealFiles: string[] = [];
  try {
    dealFiles = readdirSync(nadlanDir)
      .filter((f) => f.endsWith('_deals.json'))
      .map((f) => path.join(nadlanDir, f));
  } catch {
    // no captures yet
  }
  const dealRows = dealFiles.reduce((acc, f) => acc + countJsonArray(f, 'items'), 0);

  const settlementsFile = path.join(datagovDir, 'settlements.json');
  const yeshuvimFile = path.join(datagovDir, 'yeshuvim.csv');

  const madlanFile = path.join(raw, 'madlan', 'madlan_deals_sample.csv');

  return [
    {
      id: 'deals',
      label: 'עסקאות (nadlan.gov.il)',
      rows: dealRows,
      files: dealFiles.length,
      fetchedAt: newestMtime(dealFiles),
      updatable: true,
    },
    {
      id: 'madlan',
      label: 'דגימת מדלן (קובץ האתגר)',
      rows: countCsvRows(madlanFile),
      files: 1,
      fetchedAt: newestMtime([madlanFile]),
      updatable: false,
    },
    {
      id: 'settlements',
      label: 'יישובים (data.gov.il)',
      rows: countJsonArray(settlementsFile),
      files: 1,
      fetchedAt: newestMtime([settlementsFile]),
      updatable: true,
    },
    {
      id: 'population',
      label: 'אוכלוסייה (רשות האוכלוסין)',
      rows: countCsvRows(yeshuvimFile),
      files: 1,
      fetchedAt: newestMtime([yeshuvimFile]),
      updatable: true,
    },
  ];
}
