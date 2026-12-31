import { describe, expect, it } from 'vitest';
import {
  buildOccupancyReport,
  countSessionsInPeriod,
  daysBetweenInclusive,
  type OccupancyClassInput,
} from '../src/modules/reports/reports.service';

function classInput(overrides: Partial<OccupancyClassInput> = {}): OccupancyClassInput {
  return {
    id: 'c1',
    name: 'Adulto Iniciante',
    instructorName: 'Prof. Key',
    room: 'Tatame 1',
    weekDays: [1, 3, 5],
    daysOfWeek: 'Seg, Qua, Sex',
    startTime: '19:00',
    endTime: '20:30',
    capacity: 20,
    enrolledCount: 10,
    attendancesCount: 0,
    ...overrides,
  };
}

describe('countSessionsInPeriod', () => {
  it('conta as datas do período que caem nos dias da turma', () => {
    // 2026-12-28 (seg) a 2027-01-03 (dom): seg, qua, sex = 3
    expect(countSessionsInPeriod([1, 3, 5], '2026-12-28', '2027-01-03')).toBe(3);
    // terça e quinta em uma semana
    expect(countSessionsInPeriod([2, 4], '2026-12-28', '2027-01-03')).toBe(2);
    // turma sem dias não tem aulas
    expect(countSessionsInPeriod([], '2026-12-28', '2027-01-03')).toBe(0);
    // período invertido
    expect(countSessionsInPeriod([1], '2027-01-03', '2026-12-28')).toBe(0);
  });

  it('calcula a quantidade de dias do período', () => {
    expect(daysBetweenInclusive('2026-12-28', '2027-01-03')).toBe(7);
    expect(daysBetweenInclusive('2026-12-28', '2026-12-28')).toBe(1);
  });
});

describe('buildOccupancyReport', () => {
  it('calcula média por aula, ocupação e vínculos', () => {
    const report = buildOccupancyReport(
      [
        classInput({ id: 'a', name: 'Turma A', attendancesCount: 30, capacity: 20, enrolledCount: 10 }),
        classInput({ id: 'b', name: 'Turma B', weekDays: [2], attendancesCount: 4, capacity: null, enrolledCount: 5 }),
      ],
      '2026-12-28',
      '2027-01-03'
    );

    const a = report.rows.find((r) => r.classGroupId === 'a')!;
    const b = report.rows.find((r) => r.classGroupId === 'b')!;

    expect(a.sessions).toBe(3);
    expect(a.averageAttendance).toBe(10);
    expect(a.occupancyRate).toBe(50);
    expect(a.enrollmentRate).toBe(50);
    expect(a.isFull).toBe(false);

    expect(b.sessions).toBe(1);
    expect(b.averageAttendance).toBe(4);
    expect(b.occupancyRate).toBeNull();
    expect(b.enrollmentRate).toBeNull();

    expect(report.totals.sessions).toBe(4);
    expect(report.totals.attendances).toBe(34);
    expect(report.totals.averageAttendancePerSession).toBe(8.5);
    expect(report.totals.enrolled).toBe(15);
    expect(report.totals.capacity).toBe(20);
  });

  it('destaca horários mais cheios e mais ociosos e turma cheia', () => {
    const report = buildOccupancyReport(
      [
        classInput({ id: 'a', name: 'Cheia', attendancesCount: 60, capacity: 10, enrolledCount: 10 }),
        classInput({ id: 'b', name: 'Vazia', attendancesCount: 3, capacity: 20, enrolledCount: 2 }),
        classInput({ id: 'c', name: 'Média', attendancesCount: 30, capacity: 20, enrolledCount: 8 }),
      ],
      '2026-12-28',
      '2027-01-03'
    );

    expect(report.busiest[0].name).toBe('Cheia');
    expect(report.idlest[0].name).toBe('Vazia');
    expect(report.rows.find((r) => r.classGroupId === 'a')!.isFull).toBe(true);
    expect(report.rows.find((r) => r.classGroupId === 'a')!.occupancyRate).toBe(200);
  });

  it('ignora turmas sem aulas no período nos rankings', () => {
    const report = buildOccupancyReport(
      [classInput({ id: 'a', weekDays: [], attendancesCount: 0 })],
      '2026-12-28',
      '2027-01-03'
    );
    expect(report.rows[0].sessions).toBe(0);
    expect(report.rows[0].averageAttendance).toBe(0);
    expect(report.busiest).toHaveLength(0);
    expect(report.idlest).toHaveLength(0);
  });
});
