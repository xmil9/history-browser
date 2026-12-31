export type Era = 'BCE' | 'CE';

export interface HistoryEvent {
  rank: number;
  year: number;
  month: number | null;
  day: number | null;
  yearLabel: string;
  title: string;
  summary: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
}

export interface ContinentHistory {
  id: string;
  name: string;
  events: HistoryEvent[];
}

export const DEFAULT_EVENT_COUNT = 10;
export const MIN_EVENT_COUNT = 1;
export const MAX_EVENT_COUNT = 50;
export const MAX_TOPIC_LENGTH = 80;

export interface HistorySearchResponse {
  startYear: number | null;
  endYear: number | null;
  eventCount: number;
  topic: string | null;
  periodLabel: string;
  continents: ContinentHistory[];
}
