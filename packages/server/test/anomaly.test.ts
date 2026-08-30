import { AnomalyClassificationSchema } from '@deallens/shared';
import { describe, expect, test } from 'vitest';
import { ANOMALY_TYPES, explainAnomaly } from '../src/pipeline/anomalyExplainer.ts';

// The full set of anomaly ids that madlanQuality() (pipeline/sources.ts) can emit
// via its add() calls. The explainer MUST cover every one — a new rule without an
// explanation should fail this test loudly.
const EMITTED_ANOMALY_IDS = [
  'empty_deal_id',
  'duplicate_deal_id',
  'exact_duplicate_rows',
  'empty_city',
  'non_boolean_flags',
  'unparseable_dates',
  'unparseable_prices',
];

describe('anomaly explainer (#5)', () => {
  test('every emitted anomaly type has a valid deterministic classification', () => {
    for (const id of EMITTED_ANOMALY_IDS) {
      const { classification, reasoning } = explainAnomaly(id, 1);
      // classification is one of the three valid verdicts
      expect(AnomalyClassificationSchema.safeParse(classification).success).toBe(true);
      // reasoning is a non-empty rationale, not a placeholder
      expect(reasoning.trim().length).toBeGreaterThan(0);
    }
  });

  test('the explainer covers exactly the ids the auditor can emit', () => {
    expect(new Set(ANOMALY_TYPES)).toEqual(new Set(EMITTED_ANOMALY_IDS));
  });

  test('classification is deterministic — same input, same verdict', () => {
    for (const id of EMITTED_ANOMALY_IDS) {
      expect(explainAnomaly(id, 3)).toEqual(explainAnomaly(id, 99));
    }
  });

  test('the known-error rules are classified as error (dedup handles them)', () => {
    expect(explainAnomaly('duplicate_deal_id', 5).classification).toBe('error');
    expect(explainAnomaly('exact_duplicate_rows', 2).classification).toBe('error');
  });

  test('an unknown anomaly type falls back to needs_human, never throws', () => {
    const r = explainAnomaly('some_future_rule', 1);
    expect(r.classification).toBe('needs_human');
    expect(r.reasoning.trim().length).toBeGreaterThan(0);
  });
});
