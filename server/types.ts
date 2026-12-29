export const CONTINENTS = [
  { id: 'europe', name: 'Europe' },
  { id: 'northAmerica', name: 'North America' },
  { id: 'southAmerica', name: 'South America' },
  { id: 'asia', name: 'Asia' },
  { id: 'africa', name: 'Africa' },
  { id: 'australia', name: 'Australia' },
] as const;

export type ContinentId = (typeof CONTINENTS)[number]['id'];

export interface HistoryEvent {
  rank: number;
  year: number;
  yearLabel: string;
  title: string;
  summary: string;
  location: string;
}

export interface ContinentHistory {
  id: ContinentId;
  name: string;
  events: HistoryEvent[];
}

export const DEFAULT_EVENT_COUNT = 10;
export const MIN_EVENT_COUNT = 1;
export const MAX_EVENT_COUNT = 50;

export interface HistorySearchRequest {
  startYear: number;
  endYear: number;
  eventCount: number;
}

export interface HistorySearchResponse {
  startYear: number;
  endYear: number;
  eventCount: number;
  periodLabel: string;
  continents: ContinentHistory[];
}
