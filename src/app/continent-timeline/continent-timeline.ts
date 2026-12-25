import { Component, computed, input, signal } from '@angular/core';
import { ContinentHistory, HistoryEvent } from '../models/history.models';

interface TimelineMarker {
  event: HistoryEvent;
  left: number;
  lane: number;
}

@Component({
  selector: 'app-continent-timeline',
  templateUrl: './continent-timeline.html',
  styleUrl: './continent-timeline.scss',
})
export class ContinentTimeline {
  readonly continent = input.required<ContinentHistory>();
  readonly startYear = input.required<number>();
  readonly endYear = input.required<number>();

  protected readonly selectedRank = signal<number | null>(null);

  protected readonly startLabel = computed(() => this.formatYear(this.startYear()));
  protected readonly endLabel = computed(() => this.formatYear(this.endYear()));
  protected readonly markers = computed(() => this.buildMarkers());
  protected readonly laneCount = computed(() =>
    Math.max(1, ...this.markers().map((marker) => marker.lane + 1)),
  );
  protected readonly selectedEvent = computed(() => {
    const events = this.continent().events;
    const rank = this.selectedRank();
    return events.find((event) => event.rank === rank) ?? events[0] ?? null;
  });

  protected select(event: HistoryEvent): void {
    this.selectedRank.set(event.rank);
  }

  protected isSelected(event: HistoryEvent): boolean {
    return this.selectedEvent()?.rank === event.rank;
  }

  private buildMarkers(): TimelineMarker[] {
    const startYear = this.startYear();
    const endYear = this.endYear();
    const span = Math.max(endYear - startYear, 1);
    const laneByYear = new Map<number, number>();

    const yearCounts = new Map<number, number>();
    for (const event of this.continent().events) {
      yearCounts.set(event.year, (yearCounts.get(event.year) ?? 0) + 1);
    }

    return this.continent().events.map((event) => {
      const lane = laneByYear.get(event.year) ?? 0;
      laneByYear.set(event.year, lane + 1);
      const rawLeft = ((event.year - startYear) / span) * 100;
      const count = yearCounts.get(event.year) ?? 1;
      let spread = 0;
      if (count > 1 && event.year === startYear) {
        spread = lane * 2.6;
      } else if (count > 1 && event.year === endYear) {
        spread = -lane * 2.6;
      } else if (count > 1) {
        spread = (lane - (count - 1) / 2) * 2.6;
      }
      const clamped = Math.min(96, Math.max(4, rawLeft));
      return {
        event,
        left: Math.min(98, Math.max(2, clamped + spread)),
        lane,
      };
    });
  }

  private formatYear(year: number): string {
    return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`;
  }
}
