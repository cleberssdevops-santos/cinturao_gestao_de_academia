import { describe, expect, it } from 'vitest';
import {
  ageGroupForBirthDate,
  buildCandidates,
  evaluateCriteria,
  monthsBetween,
  resolveRule,
  type EligibilityAggregates,
  type EligibleAthlete,
  type GraduationRule,
} from '../src/modules/graduations/graduations.service';

function athlete(id: string, fullName: string, extra: Partial<EligibleAthlete> = {}): EligibleAthlete {
  return {
    id,
    fullName,
    nickname: null,
    photoUrl: null,
    belt: 'WHITE',
    stripes: 0,
    enrollmentDate: new Date('2026-01-01T00:00:00.000Z'),
    ...extra,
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

const REFERENCE = new Date('2026-12-29T12:00:00.000Z');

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

    const candidates = buildCandidates(athletes, [], 30, aggregates, REFERENCE);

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

    const candidates = buildCandidates(athletes, [], 30, aggregates, REFERENCE);
    const ana = candidates.find((c) => c.athlete.id === 'a');
    const bruno = candidates.find((c) => c.athlete.id === 'b');

    expect(ana?.progressPercent).toBe(100);
    expect(ana?.totalClasses).toBe(0);
    expect(bruno?.progressPercent).toBe(0);
    expect(bruno?.isEligible).toBe(false);
    expect(bruno?.lastCheckInAt).toBeNull();
  });

  it('usa a meta da regra da faixa/idade em vez da meta padrão', () => {
    const rules: GraduationRule[] = [
      {
        belt: 'GREY',
        ageGroup: 'CHILD',
        classesPerStripe: 10,
        minMonthsInBelt: 0,
        minTechnicalScore: null,
        minBehaviorScore: null,
        requireCompetition: false,
      },
    ];
    const kid = athlete('k', 'Kid', {
      belt: 'GREY',
      birthDate: new Date('2016-05-01T00:00:00.000Z'),
    });
    const aggregates = emptyAggregates();
    aggregates.classesSincePromotion.set('k', 10);

    const [candidate] = buildCandidates([kid], rules, 30, aggregates, REFERENCE);
    expect(candidate.ageGroup).toBe('CHILD');
    expect(candidate.classesPerStripe).toBe(10);
    expect(candidate.isEligible).toBe(true);
  });
});

describe('ageGroupForBirthDate', () => {
  it('classifica menores de 16 anos como infantil e 16+ como adulto', () => {
    expect(ageGroupForBirthDate(new Date('2011-01-01T00:00:00.000Z'), REFERENCE)).toBe('CHILD');
    expect(ageGroupForBirthDate(new Date('2010-12-29T00:00:00.000Z'), REFERENCE)).toBe('ADULT');
    expect(ageGroupForBirthDate(null, REFERENCE)).toBe('ADULT');
  });
});

describe('resolveRule', () => {
  const rules: GraduationRule[] = [
    {
      belt: 'WHITE',
      ageGroup: 'ADULT',
      classesPerStripe: 40,
      minMonthsInBelt: 0,
      minTechnicalScore: null,
      minBehaviorScore: null,
      requireCompetition: false,
    },
  ];

  it('prioriza a regra exata de faixa + faixa etária', () => {
    const rule = resolveRule('WHITE', 'ADULT', rules, 30);
    expect(rule.classesPerStripe).toBe(40);
  });

  it('cai para a mesma faixa na outra faixa etária quando não há regra exata', () => {
    const rule = resolveRule('WHITE', 'CHILD', rules, 30);
    expect(rule.classesPerStripe).toBe(40);
    expect(rule.ageGroup).toBe('CHILD');
  });

  it('usa a meta padrão da unidade quando não há regra configurada', () => {
    const rule = resolveRule('BLUE', 'ADULT', rules, 30);
    expect(rule.classesPerStripe).toBe(30);
    expect(rule.minMonthsInBelt).toBe(0);
    expect(rule.minTechnicalScore).toBeNull();
  });
});

describe('evaluateCriteria', () => {
  const baseRule: GraduationRule = {
    belt: 'BLUE',
    ageGroup: 'ADULT',
    classesPerStripe: 30,
    minMonthsInBelt: 6,
    minTechnicalScore: 7,
    minBehaviorScore: 8,
    requireCompetition: true,
  };

  it('marca todos os critérios como atendidos quando o atleta cumpre tudo', () => {
    const a = athlete('a', 'Ana', {
      belt: 'BLUE',
      enrollmentDate: new Date('2025-01-01T00:00:00.000Z'),
      technicalEvaluation: 8,
      behaviorEvaluation: 9,
      competitionResults: '1º lugar Open 2026',
    });
    const aggregates = emptyAggregates();
    aggregates.classesSincePromotion.set('a', 30);
    aggregates.lastPromotion.set('a', new Date('2026-01-01T00:00:00.000Z'));

    const criteria = evaluateCriteria(a, baseRule, aggregates, REFERENCE);
    expect(criteria.every((c) => c.met)).toBe(true);
    expect(criteria.map((c) => c.key)).toEqual([
      'classes',
      'timeInBelt',
      'technical',
      'behavior',
      'competition',
    ]);
  });

  it('aponta o motivo de cada critério pendente', () => {
    const a = athlete('a', 'Ana', {
      belt: 'BLUE',
      enrollmentDate: new Date('2026-10-01T00:00:00.000Z'),
      technicalEvaluation: 5,
      behaviorEvaluation: null,
      competitionResults: '',
    });
    const aggregates = emptyAggregates();
    aggregates.classesSincePromotion.set('a', 12);
    aggregates.lastPromotion.set('a', new Date('2026-10-01T00:00:00.000Z'));

    const criteria = evaluateCriteria(a, baseRule, aggregates, REFERENCE);
    const byKey = Object.fromEntries(criteria.map((c) => [c.key, c]));

    expect(byKey.classes.met).toBe(false);
    expect(byKey.classes.reason).toContain('Faltam 18');
    expect(byKey.timeInBelt.met).toBe(false);
    expect(byKey.timeInBelt.reason).toContain('Faltam 4 mês');
    expect(byKey.technical.met).toBe(false);
    expect(byKey.technical.reason).toContain('abaixo do mínimo 7');
    expect(byKey.behavior.met).toBe(false);
    expect(byKey.behavior.reason).toContain('não registrada');
    expect(byKey.competition.met).toBe(false);
    expect(byKey.competition.reason).toContain('Nenhum resultado');
  });

  it('não exige critérios opcionais quando a regra não os define', () => {
    const rule: GraduationRule = {
      ...baseRule,
      minMonthsInBelt: 0,
      minTechnicalScore: null,
      minBehaviorScore: null,
      requireCompetition: false,
    };
    const a = athlete('a', 'Ana', { belt: 'BLUE' });
    const aggregates = emptyAggregates();
    aggregates.classesSincePromotion.set('a', 30);

    const criteria = evaluateCriteria(a, rule, aggregates, REFERENCE);
    expect(criteria).toHaveLength(1);
    expect(criteria[0].key).toBe('classes');
    expect(criteria[0].met).toBe(true);
  });

  it('calcula meses completos entre datas', () => {
    expect(
      monthsBetween(new Date('2026-01-15T00:00:00.000Z'), new Date('2026-07-14T00:00:00.000Z'))
    ).toBe(5);
    expect(
      monthsBetween(new Date('2026-01-15T00:00:00.000Z'), new Date('2026-07-15T00:00:00.000Z'))
    ).toBe(6);
  });
});
