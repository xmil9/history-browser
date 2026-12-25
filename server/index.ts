import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { collectHistory, formatPeriod, sortHistoryChronologically } from './gemini';
import type { HistorySearchRequest, HistorySearchResponse } from './types';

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

function parseRequest(body: unknown): HistorySearchRequest {
  if (typeof body !== 'object' || body === null) {
    throw new Error('Request body must be a JSON object.');
  }

  const record = body as Record<string, unknown>;
  const startYear = parseYear(record.startYear);
  const endYear = parseYear(record.endYear);

  if (startYear === null || endYear === null) {
    throw new Error('Enter whole start and end years. Use negative numbers for BCE.');
  }
  if (startYear < -10000 || endYear > 2100) {
    throw new Error('Years must be between 10000 BCE and 2100 CE.');
  }
  if (startYear > endYear) {
    throw new Error('The start year must be earlier than or equal to the end year.');
  }

  return { startYear, endYear };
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
    const cacheKey = `${request.startYear}:${request.endYear}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      res.json(sortHistoryChronologically(cached));
      return;
    }

    const result = sortHistoryChronologically(
      await collectHistory(request.startYear, request.endYear),
    );
    cache.set(cacheKey, result);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    const status = message.includes('GEMINI_API_KEY') ? 500 : 400;
    res.status(status).json({
      error: message,
      periodLabel:
        typeof req.body?.startYear === 'number' && typeof req.body?.endYear === 'number'
          ? formatPeriod(req.body.startYear, req.body.endYear)
          : undefined,
    });
  }
});

app.listen(port, () => {
  const configured = process.env.GEMINI_API_KEY?.trim() ? 'configured' : 'missing';
  console.log(`History Browser API listening on http://localhost:${port}`);
  console.log(`GEMINI_API_KEY is ${configured}`);
});
