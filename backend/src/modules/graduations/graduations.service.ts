import { prisma } from '../../utils/prisma';
import { startOfUtcDay } from '../../utils/date';

export type AgeGroup = 'CHILD' | 'ADULT';

export const AGE_GROUP_LABELS: Record<AgeGroup, string> = {
  CHILD: 'Infantil (até 15 anos)',
  ADULT: 'Adulto (16 anos ou mais)',
};

export const BELT_LABELS: Record<string, string> = {
  WHITE: 'Branca',
  GREY: 'Cinza',
  YELLOW: 'Amarela',
  ORANGE: 'Laranja',
  GREEN: 'Verde',
  BLUE: 'Azul',
  PURPLE: 'Roxa',
  BROWN: 'Marrom',
  BLACK: 'Preta',
};

/** Combinações de faixa x faixa etária configuráveis (5 infantis + 5 adultas). */
export const BELT_AGE_GROUPS: Array<{ belt: string; ageGroup: AgeGroup }> = [
  { belt: 'WHITE', ageGroup: 'CHILD' },
  { belt: 'GREY', ageGroup: 'CHILD' },
  { belt: 'YELLOW', ageGroup: 'CHILD' },
  { belt: 'ORANGE', ageGroup: 'CHILD' },
  { belt: 'GREEN', ageGroup: 'CHILD' },
  { belt: 'WHITE', ageGroup: 'ADULT' },
  { belt: 'BLUE', ageGroup: 'ADULT' },
  { belt: 'PURPLE', ageGroup: 'ADULT' },
  { belt: 'BROWN', ageGroup: 'ADULT' },
  { belt: 'BLACK', ageGroup: 'ADULT' },
];

export interface GraduationRule {
  belt: string;
  ageGroup: AgeGroup;
  classesPerStripe: number;
  minMonthsInBelt: number;
  minTechnicalScore: number | null;
  minBehaviorScore: number | null;
  requireCompetition: boolean;
}

export interface EligibleAthlete {
  id: string;
  fullName: string;
  nickname: string | null;
  photoUrl: string | null;
  belt: string;
  stripes: number;
  enrollmentDate: Date;
  birthDate?: Date | null;
  technicalEvaluation?: number | null;
  behaviorEvaluation?: number | null;
  competitionResults?: string | null;
}

export type CriterionKey = 'classes' | 'timeInBelt' | 'technical' | 'behavior' | 'competition';

export interface CriterionResult {
  key: CriterionKey;
  label: string;
  required: boolean;
  met: boolean;
  current: string;
  target: string;
  reason: string | null;
}

export interface GraduationCandidate {
  athlete: EligibleAthlete;
  ageGroup: AgeGroup;
  rule: GraduationRule;
  totalClasses: number;
  classesSincePromotion: number;
  classesPerStripe: number;
  progressPercent: number;
  isEligible: boolean;
  criteria: CriterionResult[];
  pendingCriteria: string[];
  lastPromotionAt: Date | null;
  lastCheckInAt: Date | null;
}

export interface EligibilityAggregates {
  totalClasses: Map<string, number>;
  classesSincePromotion: Map<string, number>;
  lastCheckIn: Map<string, Date>;
  lastPromotion: Map<string, Date>;
}

/** Idade completa em anos na data de referência. */
export function ageInYears(birthDate: Date, reference: Date = new Date()): number {
  let age = reference.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDiff = reference.getUTCMonth() - birthDate.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && reference.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }
  return age;
}

/** Menores de 16 anos são faixa etária infantil; sem data de nascimento, adulto. */
export function ageGroupForBirthDate(
  birthDate: Date | null | undefined,
  reference: Date = new Date()
): AgeGroup {
  if (!birthDate) return 'ADULT';
  return ageInYears(birthDate, reference) < 16 ? 'CHILD' : 'ADULT';
}

/** Meses completos entre duas datas. */
export function monthsBetween(from: Date, to: Date): number {
  let months =
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  if (to.getUTCDate() < from.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

export function defaultRule(
  belt: string,
  ageGroup: AgeGroup,
  classesPerStripe: number
): GraduationRule {
  return {
    belt,
    ageGroup,
    classesPerStripe,
    minMonthsInBelt: 0,
    minTechnicalScore: null,
    minBehaviorScore: null,
    requireCompetition: false,
  };
}

/**
 * Regra efetiva do atleta: procura (faixa, faixa etária); se não houver,
 * tenta a mesma faixa na outra faixa etária; senão usa a meta padrão da unidade.
 */
export function resolveRule(
  belt: string,
  ageGroup: AgeGroup,
  rules: GraduationRule[],
  defaultClassesPerStripe: number
): GraduationRule {
  const exact = rules.find((r) => r.belt === belt && r.ageGroup === ageGroup);
  if (exact) return exact;
  const otherGroup: AgeGroup = ageGroup === 'CHILD' ? 'ADULT' : 'CHILD';
  const sameBelt = rules.find((r) => r.belt === belt && r.ageGroup === otherGroup);
  if (sameBelt) return { ...sameBelt, ageGroup };
  return defaultRule(belt, ageGroup, defaultClassesPerStripe);
}

export function evaluateCriteria(
  athlete: EligibleAthlete,
  rule: GraduationRule,
  aggregates: EligibilityAggregates,
  reference: Date = new Date()
): CriterionResult[] {
  const classesSincePromotion = aggregates.classesSincePromotion.get(athlete.id) || 0;
  const lastPromotionAt = aggregates.lastPromotion.get(athlete.id) || null;
  const criteria: CriterionResult[] = [];

  // 1. Frequência: aulas desde a última graduação
  const classesMet = classesSincePromotion >= rule.classesPerStripe;
  criteria.push({
    key: 'classes',
    label: 'Aulas desde a última graduação',
    required: true,
    met: classesMet,
    current: `${classesSincePromotion} / ${rule.classesPerStripe} aulas`,
    target: `${rule.classesPerStripe} aulas`,
    reason: classesMet
      ? null
      : `Faltam ${rule.classesPerStripe - classesSincePromotion} aula(s) para a meta de ${rule.classesPerStripe}.`,
  });

  // 2. Tempo mínimo na faixa (meses desde a última promoção ou matrícula)
  if (rule.minMonthsInBelt > 0) {
    const since = lastPromotionAt ?? athlete.enrollmentDate;
    const months = monthsBetween(since, reference);
    const timeMet = months >= rule.minMonthsInBelt;
    criteria.push({
      key: 'timeInBelt',
      label: 'Tempo mínimo na faixa',
      required: true,
      met: timeMet,
      current: `${months} ${months === 1 ? 'mês' : 'meses'}`,
      target: `${rule.minMonthsInBelt} ${rule.minMonthsInBelt === 1 ? 'mês' : 'meses'}`,
      reason: timeMet
        ? null
        : `Faltam ${rule.minMonthsInBelt - months} mês(es) de tempo mínimo na faixa.`,
    });
  }

  // 3. Avaliação técnica
  if (rule.minTechnicalScore !== null) {
    const score = athlete.technicalEvaluation ?? null;
    const techMet = score !== null && score >= rule.minTechnicalScore;
    criteria.push({
      key: 'technical',
      label: 'Avaliação técnica',
      required: true,
      met: techMet,
      current: score === null ? 'Não avaliada' : `Nota ${score}`,
      target: `Nota mínima ${rule.minTechnicalScore}`,
      reason: techMet
        ? null
        : score === null
          ? `Avaliação técnica não registrada (mínimo ${rule.minTechnicalScore}).`
          : `Nota técnica ${score} abaixo do mínimo ${rule.minTechnicalScore}.`,
    });
  }

  // 4. Comportamento
  if (rule.minBehaviorScore !== null) {
    const score = athlete.behaviorEvaluation ?? null;
    const behaviorMet = score !== null && score >= rule.minBehaviorScore;
    criteria.push({
      key: 'behavior',
      label: 'Comportamento',
      required: true,
      met: behaviorMet,
      current: score === null ? 'Não avaliado' : `Nota ${score}`,
      target: `Nota mínima ${rule.minBehaviorScore}`,
      reason: behaviorMet
        ? null
        : score === null
          ? `Avaliação de comportamento não registrada (mínimo ${rule.minBehaviorScore}).`
          : `Nota de comportamento ${score} abaixo do mínimo ${rule.minBehaviorScore}.`,
    });
  }

  // 5. Resultado em competição
  if (rule.requireCompetition) {
    const hasCompetition = Boolean(athlete.competitionResults && athlete.competitionResults.trim());
    criteria.push({
      key: 'competition',
      label: 'Resultado em competição',
      required: true,
      met: hasCompetition,
      current: hasCompetition ? 'Registrado' : 'Não registrado',
      target: 'Registrar resultado em competição',
      reason: hasCompetition ? null : 'Nenhum resultado em competição registrado no cadastro.',
    });
  }

  return criteria;
}

export function buildCandidates(
  athletes: EligibleAthlete[],
  rules: GraduationRule[],
  defaultClassesPerStripe: number,
  aggregates: EligibilityAggregates,
  reference: Date = new Date()
): GraduationCandidate[] {
  return athletes
    .map((athlete) => {
      const ageGroup = ageGroupForBirthDate(athlete.birthDate, reference);
      const rule = resolveRule(athlete.belt, ageGroup, rules, defaultClassesPerStripe);
      const totalClasses = aggregates.totalClasses.get(athlete.id) || 0;
      const classesSincePromotion = aggregates.classesSincePromotion.get(athlete.id) || 0;
      const progressPercent = Math.min(
        100,
        Math.round((classesSincePromotion / rule.classesPerStripe) * 100)
      );
      const criteria = evaluateCriteria(athlete, rule, aggregates, reference);
      const pendingCriteria = criteria.filter((c) => c.required && !c.met).map((c) => c.label);
      const isEligible = pendingCriteria.length === 0;
      const lastPromotionAt = aggregates.lastPromotion.get(athlete.id) || null;
      const lastCheckInAt = aggregates.lastCheckIn.get(athlete.id) || null;

      return {
        athlete,
        ageGroup,
        rule,
        totalClasses,
        classesSincePromotion,
        classesPerStripe: rule.classesPerStripe,
        progressPercent,
        isEligible,
        criteria,
        pendingCriteria,
        lastPromotionAt,
        lastCheckInAt,
      };
    })
    .sort((a, b) => {
      if (a.isEligible !== b.isEligible) return a.isEligible ? -1 : 1;
      if (a.isEligible && b.isEligible) {
        return b.classesSincePromotion - a.classesSincePromotion;
      }
      return b.progressPercent - a.progressPercent;
    });
}

/**
 * Agrega no banco (sem carregar presenças em memória):
 * - total de presenças por atleta
 * - presenças desde a última promoção (comparando com a data UTC da promoção)
 * - última presença por atleta
 * - última promoção por atleta
 */
export async function getEligibilityAggregates(tenantId: string): Promise<EligibilityAggregates> {
  const [totalRows, sinceRows, lastCheckInRows, promotionRows] = await Promise.all([
    prisma.attendance.groupBy({
      by: ['athleteId'],
      where: { tenantId },
      _count: { _all: true },
    }),
    prisma.$queryRaw<Array<{ athlete_id: string; count: number }>>`
      SELECT a.athlete_id, COUNT(*)::int AS count
      FROM attendances a
      LEFT JOIN (
        SELECT athlete_id, MAX(promoted_at) AS last_promoted_at
        FROM belt_history
        WHERE tenant_id = ${tenantId}
        GROUP BY athlete_id
      ) h ON h.athlete_id = a.athlete_id
      WHERE a.tenant_id = ${tenantId}
        AND (h.last_promoted_at IS NULL OR a.check_in_date >= h.last_promoted_at::date)
      GROUP BY a.athlete_id
    `,
    prisma.attendance.groupBy({
      by: ['athleteId'],
      where: { tenantId },
      _max: { checkInDate: true },
    }),
    prisma.beltHistory.groupBy({
      by: ['athleteId'],
      where: { tenantId },
      _max: { promotedAt: true },
    }),
  ]);

  const totalClasses = new Map<string, number>();
  for (const row of totalRows) {
    totalClasses.set(row.athleteId, row._count._all);
  }

  const classesSincePromotion = new Map<string, number>();
  for (const row of sinceRows) {
    classesSincePromotion.set(row.athlete_id, Number(row.count));
  }

  const lastCheckIn = new Map<string, Date>();
  for (const row of lastCheckInRows) {
    if (row._max.checkInDate) {
      lastCheckIn.set(row.athleteId, row._max.checkInDate);
    }
  }

  const lastPromotion = new Map<string, Date>();
  for (const row of promotionRows) {
    if (row._max.promotedAt) {
      lastPromotion.set(row.athleteId, startOfUtcDay(row._max.promotedAt));
    }
  }

  return { totalClasses, classesSincePromotion, lastCheckIn, lastPromotion };
}

/** Carrega as regras configuradas da unidade no formato do serviço. */
export async function loadTenantRules(tenantId: string): Promise<GraduationRule[]> {
  const rows = await prisma.graduationRule.findMany({
    where: { tenantId },
    orderBy: [{ belt: 'asc' }, { ageGroup: 'asc' }],
  });
  return rows.map((r) => ({
    belt: r.belt,
    ageGroup: r.ageGroup === 'CHILD' ? 'CHILD' : 'ADULT',
    classesPerStripe: r.classesPerStripe,
    minMonthsInBelt: r.minMonthsInBelt,
    minTechnicalScore: r.minTechnicalScore,
    minBehaviorScore: r.minBehaviorScore,
    requireCompetition: r.requireCompetition,
  }));
}
