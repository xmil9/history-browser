import { HistoryEvent } from './models/history.models';

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MARKER_OVERLAP_PERCENT = 2.4;

export function compareEventDates(
  left: Pick<HistoryEvent, 'year' | 'month' | 'day'>,
  right: Pick<HistoryEvent, 'year' | 'month' | 'day'>,
): number {
  return (
    left.year - right.year ||
    datePart(left.month) - datePart(right.month) ||
    datePart(left.day) - datePart(right.day)
  );
}

export function eventTimelinePercent(
  event: Pick<HistoryEvent, 'year' | 'month' | 'day'>,
  startYear: number,
  endYear: number,
): number {
  const start = startYear;
  const end = endYear + 1;
  const span = Math.max(end - start, 1);
  const time = event.year + yearFraction(event);
  return ((time - start) / span) * 100;
}

export function timelineTickYears(startYear: number, endYear: number): number[] {
  if (endYear <= startYear) {
    return [startYear];
  }

  const yearCount = endYear - startYear + 1;
  const tickCount = Math.min(4, yearCount);
  const years: number[] = [];

  for (let index = 0; index < tickCount; index++) {
    const year = Math.round(startYear + ((endYear - startYear) * index) / (tickCount - 1));
    if (!years.includes(year)) {
      years.push(year);
    }
  }

  return years;
}

export function assignTimelineLanes(positions: number[]): number[] {
  const lanes: number[] = [];
  const occupied: number[][] = [];

  for (const position of positions) {
    let lane = 0;
    while (occupied[lane]?.some((other) => Math.abs(other - position) < MARKER_OVERLAP_PERCENT)) {
      lane += 1;
    }
    occupied[lane] ??= [];
    occupied[lane].push(position);
    lanes.push(lane);
  }

  return lanes;
}

function yearFraction(event: Pick<HistoryEvent, 'year' | 'month' | 'day'>): number {
  if (event.month === null) {
    return 0;
  }

  const monthIndex = event.month - 1;
  const day = event.day ?? 1;
  const dayOfYear = daysBeforeMonth(event.year, event.month) + day;
  return (dayOfYear - 1) / daysInYear(event.year);
}

function daysBeforeMonth(year: number, month: number): number {
  let days = 0;
  for (let index = 1; index < month; index++) {
    days += daysInMonth(year, index);
  }
  return days;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2 && isLeapYear(year)) {
    return 29;
  }
  return DAYS_IN_MONTH[month - 1] ?? 30;
}

function daysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

function isLeapYear(year: number): boolean {
  const absoluteYear = Math.abs(year);
  return absoluteYear % 4 === 0 && (absoluteYear % 100 !== 0 || absoluteYear % 400 === 0);
}

function datePart(value: number | null): number {
  return value ?? 0;
}
