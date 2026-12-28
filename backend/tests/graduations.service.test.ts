import { describe, expect, it } from 'vitest';
import {
  buildCandidates,
  type EligibilityAggregates,
  type EligibleAthlete,
} from '../src/modules/graduations/graduations.service';

function athlete(id: string, fullName: string): EligibleAthlete {
  return {
    id,
    fullName,
    nickname: null,
    photoUrl: null,
    belt: 'WHITE',
    stripes: 0,
    enrollmentDate: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function emptyAggregates(): EligibilityAggregates {
  return {
    totalClasses: new Map(),
    classesSincePromotion: new Map(),
    lastCheckIn: new Map(),
    lastPromotion: new Map(),
  };
}

describe('buildCandidates', () => {
  it('calcula progresso, elegibilidade e ordena elegíveis primeiro', () => {
    const athletes = [athlete('a', 'Ana'), athlete('b', 'Bruno'), athlete('c', 'Carla')];
    const aggregates = emptyAggregates();
    aggregates.totalClasses.set('a', 10);
    aggregates.classesSincePromotion.set('a', 10);
    aggregates.totalClasses.set('b', 30);
    aggregates.classesSincePromotion.set('b', 30);
    aggregates.totalClasses.set('c', 25);
    aggregates.classesSincePromotion.set('c', 25);

    const candidates = buildCandidates(athletes, 30, aggregates);

    expect(candidates.map((c) => c.athlete.id)).toEqual(['b', 'c', 'a']);
    expect(candidates[0].isEligible).toBe(true);
    expect(candidates[0].progressPercent).toBe(100);
    expect(candidates[1].isEligible).toBe(false);
    expect(candidates[1].progressPercent).toBe(83);
    expect(candidates[2].progressPercent).toBe(33);
  });

  it('limita o progresso a 100% e usa zero quando não há dados', () => {
    const athletes = [athlete('a', 'Ana'), athlete('b', 'Bruno')];
    const aggregates = emptyAggregates();
    aggregates.classesSincePromotion.set('a', 45);

    const candidates = buildCandidates(athletes, 30, aggregates);
    const ana = candidates.find((c) => c.athlete.id === 'a');
    const bruno = candidates.find((c) => c.athlete.id === 'b');

    expect(ana?.progressPercent).toBe(100);
    expect(ana?.totalClasses).toBe(0);
    expect(bruno?.progressPercent).toBe(0);
    expect(bruno?.isEligible).toBe(false);
    expect(bruno?.lastCheckInAt).toBeNull();
  });
});
