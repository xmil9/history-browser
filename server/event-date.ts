const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export interface EventDateParts {
  year: number;
  month: number | null;
  day: number | null;
}

export function formatYear(year: number): string {
  if (year < 0) {
    return `${Math.abs(year)} BCE`;
  }
  return `${year} CE`;
}

export function formatEventDate(year: number, month: number | null, day: number | null): string {
  const yearLabel = formatYear(year);
  if (month === null) {
    return yearLabel;
  }

  const monthName = MONTH_NAMES[month - 1];
  if (!monthName) {
    return yearLabel;
  }
  if (day === null) {
    return `${monthName} ${yearLabel}`;
  }
  return `${monthName} ${day}, ${yearLabel}`;
}

export function asMonth(value: unknown): number | null {
  const month = asWholeNumber(value);
  return month !== null && month >= 1 && month <= 12 ? month : null;
}

export function asDay(value: unknown, month: number | null): number | null {
  if (month === null) {
    return null;
  }
  const day = asWholeNumber(value);
  if (day === null || day < 1 || day > DAYS_IN_MONTH[month - 1]) {
    return null;
  }
  return day;
}

export function compareEventDates(left: EventDateParts, right: EventDateParts): number {
  return (
    left.year - right.year ||
    datePart(left.month) - datePart(right.month) ||
    datePart(left.day) - datePart(right.day)
  );
}

function datePart(value: number | null): number {
  return value ?? 0;
}

function asWholeNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    return Number(value.trim());
  }
  return null;
}
