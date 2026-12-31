import { GoogleGenAI } from '@google/genai';
import {
  asDay,
  asMonth,
  compareEventDates,
  formatEventDate,
  formatYear,
} from './event-date';
import {
  CONTINENTS,
  type ContinentHistory,
  type ContinentId,
  type HistoryEvent,
  type HistorySearchResponse,
} from './types';

export { formatYear } from './event-date';

const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL,
  'gemini-helium',
  'gemini-2.5-flash',
  'gemini-3.8-flash',
].filter((model, index, list): model is string => Boolean(model) && list.indexOf(model) === index);

const MODEL_TIMEOUT_MS = 120_000;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    continents: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            enum: CONTINENTS.map((continent) => continent.id),
          },
          events: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                year: { type: 'integer' },
                month: { type: ['integer', 'null'] },
                day: { type: ['integer', 'null'] },
                title: { type: 'string' },
                summary: { type: 'string' },
                location: { type: 'string' },
                latitude: { type: ['number', 'null'] },
                longitude: { type: ['number', 'null'] },
              },
              required: ['year', 'title', 'summary', 'location', 'latitude', 'longitude'],
            },
          },
        },
        required: ['id', 'events'],
      },
    },
  },
  required: ['continents'],
};

export function formatPeriod(startYear: number | null, endYear: number | null): string {
  if (startYear !== null && endYear !== null) {
    if (startYear === endYear) {
      return formatYear(startYear);
    }
    return `${formatYear(startYear)} – ${formatYear(endYear)}`;
  }
  if (startYear !== null) {
    return `From ${formatYear(startYear)}`;
  }
  if (endYear !== null) {
    return `Through ${formatYear(endYear)}`;
  }
  return 'All years';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function asCoordinate(value: unknown, min: number, max: number): number | null {
  let coordinate: number | null = null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    coordinate = value;
  } else if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      coordinate = parsed;
    }
  }
  if (coordinate === null || coordinate < min || coordinate > max) {
    return null;
  }
  return coordinate;
}

function asYear(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value !== 0) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    const year = Number(value.trim());
    return year === 0 ? null : year;
  }
  return null;
}

function eventInPeriod(year: number, startYear: number | null, endYear: number | null): boolean {
  if (startYear !== null && year < startYear) {
    return false;
  }
  if (endYear !== null && year > endYear) {
    return false;
  }
  return true;
}

export function sortEventsChronologically(events: HistoryEvent[]): HistoryEvent[] {
  return [...events]
    .sort((left, right) => compareEventDates(left, right) || left.title.localeCompare(right.title))
    .map((event, index) => ({
      ...event,
      rank: index + 1,
    }));
}

export function sortHistoryChronologically(
  response: HistorySearchResponse,
): HistorySearchResponse {
  return {
    ...response,
    continents: response.continents.map((continent) => ({
      ...continent,
      events: sortEventsChronologically(continent.events),
    })),
  };
}

function normalizeEvents(
  rawEvents: unknown,
  startYear: number | null,
  endYear: number | null,
  eventCount: number,
): HistoryEvent[] {
  if (!Array.isArray(rawEvents)) {
    return [];
  }

  const events: HistoryEvent[] = [];
  for (const item of rawEvents) {
    if (!isRecord(item)) {
      continue;
    }
    const year = asYear(item.year);
    const month = asMonth(item.month);
    const day = asDay(item.day, month);
    const title = asString(item.title);
    const summary = asString(item.summary);
    const location = asString(item.location);
    const latitude = asCoordinate(item.latitude, -90, 90);
    const longitude = asCoordinate(item.longitude, -180, 180);
    const hasCoordinates = latitude !== null && longitude !== null;
    if (year === null || !title || !eventInPeriod(year, startYear, endYear)) {
      continue;
    }
    events.push({
      rank: events.length + 1,
      year,
      month,
      day,
      yearLabel: formatEventDate(year, month, day),
      title,
      summary: summary || title,
      location: location || 'Unspecified',
      latitude: hasCoordinates ? latitude : null,
      longitude: hasCoordinates ? longitude : null,
    });
    if (events.length === eventCount) {
      break;
    }
  }
  return sortEventsChronologically(events);
}

function normalizeResponse(
  payload: unknown,
  startYear: number | null,
  endYear: number | null,
  eventCount: number,
  topic: string | null,
): HistorySearchResponse {
  if (!isRecord(payload) || !Array.isArray(payload.continents)) {
    throw new Error('Gemini returned an unexpected history payload.');
  }

  const byId = new Map<ContinentId, HistoryEvent[]>();
  for (const item of payload.continents) {
    if (!isRecord(item) || typeof item.id !== 'string') {
      continue;
    }
    const continent = CONTINENTS.find((entry) => entry.id === item.id);
    if (!continent) {
      continue;
    }
    byId.set(continent.id, normalizeEvents(item.events, startYear, endYear, eventCount));
  }

  const continents: ContinentHistory[] = CONTINENTS.map((continent) => ({
    id: continent.id,
    name: continent.name,
    events: byId.get(continent.id) ?? [],
  }));

  if (topic) {
    const totalEvents = continents.reduce((sum, continent) => sum + continent.events.length, 0);
    if (totalEvents === 0) {
      throw new Error(`Gemini did not return events related to "${topic}".`);
    }
  } else {
    const missing = continents.filter((continent) => continent.events.length < eventCount);
    if (missing.length > 0) {
      const names = missing.map((continent) => continent.name).join(', ');
      throw new Error(`Gemini did not return ${eventCount} events for: ${names}.`);
    }
  }

  return sortHistoryChronologically({
    startYear,
    endYear,
    eventCount,
    topic,
    periodLabel: formatPeriod(startYear, endYear),
    continents,
  });
}

function periodInstruction(startYear: number | null, endYear: number | null): string {
  if (startYear !== null && endYear !== null) {
    return 'Every event year must fall inside the requested period, inclusive.';
  }
  if (startYear !== null) {
    return `The period has an open end. Every event year must be ${startYear} or later.`;
  }
  if (endYear !== null) {
    return `The period has an open beginning. Every event year must be ${endYear} or earlier.`;
  }
  return 'The period has an open beginning and an open end. Events may come from any year.';
}

function buildPrompt(
  startYear: number | null,
  endYear: number | null,
  eventCount: number,
  topic: string | null,
): string {
  const period = formatPeriod(startYear, endYear);
  const lines = [
    topic
      ? `Identify up to ${eventCount} of the most important historical events related to "${topic}" in each of these regions during ${period}:`
      : `Identify the ${eventCount} most important historical events in each of these regions during ${period}:`,
    'Europe, North America, South America, Asia, Africa, and Australia.',
    'Use signed years: BCE years are negative (for example 44 BCE is -44) and CE years are positive.',
    periodInstruction(startYear, endYear),
    'When the month is historically attested, include month as an integer from 1 to 12.',
    'When the day is historically attested, include day as an integer from 1 to 31.',
    'If only the month is known, include month and set day to null.',
    'If the month is unknown, set month and day to null.',
    'Do not invent a month or day.',
    'Rank events from most important to least important for that region.',
    'Prefer well-attested political, military, scientific, cultural, economic, and social turning points.',
    'Keep titles concise and summaries to one or two factual sentences.',
    'For each event, include latitude and longitude as decimal degrees for the named location.',
    'Latitude must be between -90 and 90, and longitude must be between -180 and 180.',
    'Use the coordinates of the specific place where the event occurred.',
    'If a precise place is unknown, use the best approximate coordinates for the named location.',
  ];

  if (topic) {
    lines.push(
      `Every returned event must relate to the topic "${topic}".`,
      'Do not include events that are unrelated to that topic.',
      `If a region has fewer than ${eventCount} related events in the requested period, return only the related events that occurred there.`,
      'Do not invent unrelated events to fill the requested count.',
    );
  } else if (startYear !== null && endYear !== null) {
    lines.push(
      `If a region has fewer famous events in a short period, still return the ${eventCount} most consequential events that occurred there in that period.`,
    );
  } else {
    lines.push(
      `If a region has fewer famous events in the requested period, still return the ${eventCount} most consequential events that occurred there in that period.`,
    );
  }

  lines.push('Return JSON only.');
  return lines.join(' ');
}

function readableError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Keep the original message when it is not JSON.
  }
  return raw;
}

function isRetryable(message: string): boolean {
  return /high demand|UNAVAILABLE|timeout|503|overloaded/i.test(message);
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s.`)), ms);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

async function generateWithModel(
  ai: GoogleGenAI,
  model: string,
  startYear: number | null,
  endYear: number | null,
  eventCount: number,
  topic: string | null,
): Promise<HistorySearchResponse> {
  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: buildPrompt(startYear, endYear, eventCount, topic),
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: RESPONSE_SCHEMA,
        temperature: 0.3,
        abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
      },
    }),
    MODEL_TIMEOUT_MS,
    `Gemini model ${model}`,
  );

  const text = response.text?.trim();
  if (!text) {
    throw new Error(`Gemini model ${model} returned an empty response.`);
  }

  return normalizeResponse(JSON.parse(text) as unknown, startYear, endYear, eventCount, topic);
}

export async function collectHistory(
  startYear: number | null,
  endYear: number | null,
  eventCount: number,
  topic: string | null,
): Promise<HistorySearchResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing. Add it to the .env file.');
  }

  const ai = new GoogleGenAI({ apiKey });
  let lastError: Error | null = null;

  for (const model of MODEL_CANDIDATES) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await generateWithModel(ai, model, startYear, endYear, eventCount, topic);
      } catch (error) {
        const message = readableError(error);
        lastError = new Error(message);
        console.warn(`Gemini model ${model} attempt ${attempt} failed: ${message}`);
        if (attempt === 1 && isRetryable(message)) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          continue;
        }
        break;
      }
    }
  }

  throw lastError ?? new Error('Gemini request failed.');
}
