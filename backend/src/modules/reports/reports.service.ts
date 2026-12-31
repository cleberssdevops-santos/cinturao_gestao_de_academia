import { weekdayOfDate } from '../../utils/weekdays';

export interface OccupancyClassInput {
  id: string;
  name: string;
  instructorName: string | null;
  room: string | null;
  weekDays: number[];
  daysOfWeek: string;
  startTime: string;
  endTime: string;
  capacity: number | null;
  enrolledCount: number;
  attendancesCount: number;
}

export interface OccupancyRow {
  classGroupId: string;
  name: string;
  instructorName: string | null;
  room: string | null;
  daysOfWeek: string;
  weekDays: number[];
  startTime: string;
  endTime: string;
  capacity: number | null;
  enrolledCount: number;
  sessions: number;
  attendances: number;
  averageAttendance: number;
  occupancyRate: number | null;
  enrollmentRate: number | null;
  isFull: boolean;
}

export interface OccupancyReport {
  period: { from: string; to: string; days: number };
  totals: {
    classes: number;
    sessions: number;
    attendances: number;
    averageAttendancePerSession: number;
    enrolled: number;
    capacity: number | null;
  };
  rows: OccupancyRow[];
  busiest: OccupancyRow[];
  idlest: OccupancyRow[];
}

function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Quantas vezes a turma acontece no período (dias da semana × datas). */
export function countSessionsInPeriod(
  weekDays: number[],
  from: string,
  to: string
): number {
  if (!weekDays || weekDays.length === 0) return 0;
  const start = parseISODate(from);
  const end = parseISODate(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return 0;

  const daySet = new Set(weekDays);
  let sessions = 0;
  const cursor = new Date(start.getTime());
  while (cursor <= end) {
    if (daySet.has(cursor.getUTCDay())) sessions += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return sessions;
}

export function daysBetweenInclusive(from: string, to: string): number {
  const start = parseISODate(from);
  const end = parseISODate(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return 0;
  return Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function buildOccupancyReport(
  classes: OccupancyClassInput[],
  from: string,
  to: string
): OccupancyReport {
  const rows: OccupancyRow[] = classes.map((c) => {
    const sessions = countSessionsInPeriod(c.weekDays, from, to);
    const averageAttendance = sessions > 0 ? round1(c.attendancesCount / sessions) : 0;
    const occupancyRate =
      c.capacity && c.capacity > 0 ? round1((averageAttendance / c.capacity) * 100) : null;
    const enrollmentRate =
      c.capacity && c.capacity > 0 ? round1((c.enrolledCount / c.capacity) * 100) : null;

    return {
      classGroupId: c.id,
      name: c.name,
      instructorName: c.instructorName,
      room: c.room,
      daysOfWeek: c.daysOfWeek,
      weekDays: c.weekDays,
      startTime: c.startTime,
      endTime: c.endTime,
      capacity: c.capacity,
      enrolledCount: c.enrolledCount,
      sessions,
      attendances: c.attendancesCount,
      averageAttendance,
      occupancyRate,
      enrollmentRate,
      isFull: Boolean(c.capacity && c.enrolledCount >= c.capacity),
    };
  });

  const withSessions = rows.filter((r) => r.sessions > 0);
  const busiest = [...withSessions]
    .sort((a, b) => b.averageAttendance - a.averageAttendance || b.attendances - a.attendances)
    .slice(0, 3);
  const idlest = [...withSessions]
    .sort((a, b) => a.averageAttendance - b.averageAttendance || a.attendances - b.attendances)
    .slice(0, 3);

  const totalSessions = rows.reduce((sum, r) => sum + r.sessions, 0);
  const totalAttendances = rows.reduce((sum, r) => sum + r.attendances, 0);
  const totalEnrolled = rows.reduce((sum, r) => sum + r.enrolledCount, 0);
  const capacities = rows.map((r) => r.capacity).filter((c): c is number => c !== null);
  const totalCapacity = capacities.length > 0 ? capacities.reduce((sum, c) => sum + c, 0) : null;

  return {
    period: { from, to, days: daysBetweenInclusive(from, to) },
    totals: {
      classes: rows.length,
      sessions: totalSessions,
      attendances: totalAttendances,
      averageAttendancePerSession:
        totalSessions > 0 ? round1(totalAttendances / totalSessions) : 0,
      enrolled: totalEnrolled,
      capacity: totalCapacity,
    },
    rows,
    busiest,
    idlest,
  };
}

/** Usa a lista estruturada quando existir; caso contrário, o texto legado. */
export function resolveWeekDaysForReport(
  weekDays: number[] | null | undefined,
  daysOfWeek: string
): number[] {
  if (weekDays && weekDays.length > 0) return weekDays;
  const tokens: Array<[number, string[]]> = [
    [0, ['dom', 'sun']],
    [1, ['seg', 'mon']],
    [2, ['ter', 'tue']],
    [3, ['qua', 'wed']],
    [4, ['qui', 'thu']],
    [5, ['sex', 'fri']],
    [6, ['sab', 'sáb', 'sat']],
  ];
  const lower = (daysOfWeek || '').toLowerCase();
  return tokens.filter(([, list]) => list.some((t) => lower.includes(t))).map(([day]) => day);
}

export { weekdayOfDate };
