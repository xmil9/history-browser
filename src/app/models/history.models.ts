export type Era = 'BCE' | 'CE';

export interface HistoryEvent {
  rank: number;
  year: number;
  yearLabel: string;
  title: string;
  summary: string;
  location: string;
}

export interface ContinentHistory {
  id: string;
  name: string;
  events: HistoryEvent[];
}

export interface HistorySearchResponse {
  startYear: number;
  endYear: number;
  periodLabel: string;
  continents: ContinentHistory[];
}

export interface PeriodPreset {
  label: string;
  startYear: number;
  startEra: Era;
  endYear: number;
  endEra: Era;
}
