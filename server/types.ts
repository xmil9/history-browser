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

export interface HistorySearchRequest {
  startYear: number;
  endYear: number;
}

export interface HistorySearchResponse {
  startYear: number;
  endYear: number;
  periodLabel: string;
  continents: ContinentHistory[];
}
