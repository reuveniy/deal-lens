import { type School, classifyStages, haversineKm, nearestByStage } from '@deallens/shared';
import { test as fcTest } from '@fast-check/vitest';
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';

describe('classifyStages', () => {
  test('grade bands map to the right stages', () => {
    expect(classifyStages(0, 0)).toEqual(['daycare']);
    expect(classifyStages(1, 6)).toEqual(['elementary']);
    expect(classifyStages(7, 9)).toEqual(['middle']);
    expect(classifyStages(10, 12)).toEqual(['high']);
    expect(classifyStages(1, 8)).toEqual(['elementary', 'middle']);
    expect(classifyStages(1, 12)).toEqual(['elementary', 'middle', 'high']);
    expect(classifyStages(7, 12)).toEqual(['middle', 'high']);
  });

  fcTest.prop([fc.integer({ min: 0, max: 12 }), fc.integer({ min: 0, max: 12 })])(
    'a non-daycare span always yields at least one school stage',
    (a, b) => {
      const [from, to] = a <= b ? [a, b] : [b, a];
      const stages = classifyStages(from, to);
      if (to <= 0) expect(stages).toEqual(['daycare']);
      else expect(stages.length).toBeGreaterThan(0);
    },
  );
});

describe('haversineKm', () => {
  test('is zero at the same point and symmetric', () => {
    expect(haversineKm(32, 34.8, 32, 34.8)).toBe(0);
    const ab = haversineKm(32.07, 34.78, 31.77, 35.21);
    const ba = haversineKm(31.77, 35.21, 32.07, 34.78);
    expect(ab).toBeCloseTo(ba, 6);
    // Tel Aviv <-> Jerusalem is ~52 km great-circle.
    expect(ab).toBeGreaterThan(45);
    expect(ab).toBeLessThan(60);
  });
});

describe('nearestByStage', () => {
  const schools: School[] = [
    {
      semel: '1',
      name: 'near-elem',
      settlement: 'x',
      stages: ['elementary'],
      lat: 32.01,
      lon: 34.8,
      accuracy: null,
    },
    {
      semel: '2',
      name: 'far-elem',
      settlement: 'x',
      stages: ['elementary'],
      lat: 32.5,
      lon: 34.9,
      accuracy: null,
    },
    {
      semel: '3',
      name: 'high-only',
      settlement: 'x',
      stages: ['high'],
      lat: 32.02,
      lon: 34.8,
      accuracy: null,
    },
  ];

  test('picks the closest school of each stage and leaves absent stages null', () => {
    const near = nearestByStage(32.0, 34.8, schools);
    expect(near.elementary?.school.name).toBe('near-elem');
    expect(near.high?.school.name).toBe('high-only');
    expect(near.middle).toBeNull();
    expect(near.daycare).toBeNull();
  });
});
