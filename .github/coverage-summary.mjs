// Renders the vitest json-summary coverage report as a markdown table for the
// GitHub Actions step summary ($GITHUB_STEP_SUMMARY). Usage:
//   node .github/coverage-summary.mjs packages/server/coverage/coverage-summary.json
import { readFileSync } from 'node:fs';

const file = process.argv[2];
const summary = JSON.parse(readFileSync(file, 'utf8'));

const pct = (v) => `${v.pct}%`;
const row = (name, m) =>
  `| ${name} | ${pct(m.lines)} | ${pct(m.branches)} | ${pct(m.functions)} | ${pct(m.statements)} |`;

const lines = [
  '## Server test coverage',
  '',
  '| File | Lines | Branches | Functions | Statements |',
  '|---|---|---|---|---|',
  row('**Total**', summary.total),
];

const entries = Object.entries(summary)
  .filter(([k]) => k !== 'total')
  .sort(([a], [b]) => a.localeCompare(b));
for (const [path, m] of entries) {
  const short = path.replace(/^.*packages\/server\//, '');
  lines.push(row(short, m));
}

console.log(lines.join('\n'));
