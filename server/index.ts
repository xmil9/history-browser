import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { collectHistory, formatPeriod, sortHistoryChronologically } from './gemini';
import {
  DEFAULT_EVENT_COUNT,
  MAX_EVENT_COUNT,
  MAX_TOPIC_LENGTH,
  MIN_EVENT_COUNT,
  type HistorySearchRequest,
  type HistorySearchResponse,
} from './types';

const app = express();
const port = Number(process.env.PORT ?? 3001);
const cache = new Map<string, HistorySearchResponse>();

app.use(cors({ origin: ['http://localhost:4200', 'http://127.0.0.1:4200'] }));
app.use(express.json());

function parseYear(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value !== 0) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    const year = Number(value.trim());
    return Number.isInteger(year) && year !== 0 ? year : null;
  }
  return null;
}

function parseOptionalYear(value: unknown): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const year = parseYear(value);
  if (year === null) {
    throw new Error('Enter whole start and end years. Use negative numbers for BCE.');
  }
  return year;
}

function yearInRange(year: number): boolean {
  return year >= -10000 && year <= 2100;
}

function parseEventCount(value: unknown): number | null {
  if (value === undefined || value === null || value === '') {
    return DEFAULT_EVENT_COUNT;
  }
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    return Number(value.trim());
  }
  return null;
}

function parseTopic(value: unknown): string | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string') {
    throw new Error('Topic must be text.');
  }

  const topic = value.trim().replace(/\s+/g, ' ');
  if (!topic) {
    return null;
  }
  if (topic.length > MAX_TOPIC_LENGTH) {
    throw new Error(`Keep the topic to ${MAX_TOPIC_LENGTH} characters or fewer.`);
  }
  return topic;
}

function parseRequest(body: unknown): HistorySearchRequest {
  if (typeof body !== 'object' || body === null) {
    throw new Error('Request body must be a JSON object.');
  }

  const record = body as Record<string, unknown>;
  const startYear = parseOptionalYear(record.startYear);
  const endYear = parseOptionalYear(record.endYear);
  const eventCount = parseEventCount(record.eventCount);
  const topic = parseTopic(record.topic);

  if (startYear === null && endYear === null && !topic) {
    throw new Error('Enter a start year, an end year, or a topic.');
  }
  if ((startYear !== null && !yearInRange(startYear)) || (endYear !== null && !yearInRange(endYear))) {
    throw new Error('Years must be between 10000 BCE and 2100 CE.');
  }
  if (startYear !== null && endYear !== null && startYear > endYear) {
    throw new Error('The start year must be earlier than or equal to the end year.');
  }
  if (eventCount === null || eventCount < MIN_EVENT_COUNT || eventCount > MAX_EVENT_COUNT) {
    throw new Error(`Enter a whole number of events from ${MIN_EVENT_COUNT} to ${MAX_EVENT_COUNT}.`);
  }

  return { startYear, endYear, eventCount, topic };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/events', async (req, res) => {
  try {
    const request = parseRequest(req.body);
    const cacheKey = `${request.startYear ?? ''}:${request.endYear ?? ''}:${request.eventCount}:${request.topic ?? ''}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      res.json(sortHistoryChronologically(cached));
      return;
    }

    const result = sortHistoryChronologically(
      await collectHistory(request.startYear, request.endYear, request.eventCount, request.topic),
    );
    cache.set(cacheKey, result);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    const status = message.includes('GEMINI_API_KEY') ? 500 : 400;
    res.status(status).json({
      error: message,
      periodLabel: formatPeriod(
        parseYear(req.body?.startYear),
        parseYear(req.body?.endYear),
      ),
    });
  }
});

app.listen(port, () => {
  const configured = process.env.GEMINI_API_KEY?.trim() ? 'configured' : 'missing';
  console.log(`History Browser API listening on http://localhost:${port}`);
  console.log(`GEMINI_API_KEY is ${configured}`);
});
