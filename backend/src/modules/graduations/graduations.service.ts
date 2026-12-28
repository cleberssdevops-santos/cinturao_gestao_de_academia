import { prisma } from '../../utils/prisma';
import { startOfUtcDay } from '../../utils/date';

export interface EligibleAthlete {
  id: string;
  fullName: string;
  nickname: string | null;
  photoUrl: string | null;
  belt: string;
  stripes: number;
  enrollmentDate: Date;
}

export interface GraduationCandidate {
  athlete: EligibleAthlete;
  totalClasses: number;
  classesSincePromotion: number;
  classesPerStripe: number;
  progressPercent: number;
  isEligible: boolean;
  lastPromotionAt: Date | null;
  lastCheckInAt: Date | null;
}

export interface EligibilityAggregates {
  totalClasses: Map<string, number>;
  classesSincePromotion: Map<string, number>;
  lastCheckIn: Map<string, Date>;
  lastPromotion: Map<string, Date>;
}

export function buildCandidates(
  athletes: EligibleAthlete[],
  classesPerStripe: number,
  aggregates: EligibilityAggregates
): GraduationCandidate[] {
  return athletes
    .map((athlete) => {
      const totalClasses = aggregates.totalClasses.get(athlete.id) || 0;
      const classesSincePromotion = aggregates.classesSincePromotion.get(athlete.id) || 0;
      const progressPercent = Math.min(
        100,
        Math.round((classesSincePromotion / classesPerStripe) * 100)
      );
      const isEligible = classesSincePromotion >= classesPerStripe;
      const lastPromotionAt = aggregates.lastPromotion.get(athlete.id) || null;
      const lastCheckInAt = aggregates.lastCheckIn.get(athlete.id) || null;

      return {
        athlete,
        totalClasses,
        classesSincePromotion,
        classesPerStripe,
        progressPercent,
        isEligible,
        lastPromotionAt,
        lastCheckInAt,
      };
    })
    .sort((a, b) => {
      if (a.isEligible !== b.isEligible) return a.isEligible ? -1 : 1;
      return b.classesSincePromotion - a.classesSincePromotion;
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
