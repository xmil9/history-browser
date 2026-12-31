import { Component, computed, input, output, signal } from '@angular/core';
import { assignTimelineLanes, eventTimelinePercent } from '../event-date';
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
  readonly startOpen = input(false);
  readonly endOpen = input(false);
  readonly selectedRank = input<number | null>(null);
  readonly eventSelected = output<HistoryEvent>();
  readonly titleSelected = output<string>();

  protected readonly startLabel = computed(() =>
    this.startOpen() ? 'Open' : this.formatYear(this.startYear()),
  );
  protected readonly endLabel = computed(() =>
    this.endOpen() ? 'Open' : this.formatYear(this.endYear()),
  );
  protected readonly markers = computed(() => this.buildMarkers());
  protected readonly laneCount = computed(() =>
    Math.max(1, ...this.markers().map((marker) => marker.lane + 1)),
  );
  protected readonly dismissedTooltipRank = signal<number | null>(null);

  protected selectEvent(event: HistoryEvent, clickEvent: Event): void {
    const marker = clickEvent.currentTarget;
    if (marker instanceof HTMLElement) {
      marker.blur();
    }
    this.dismissedTooltipRank.set(event.rank);
    this.eventSelected.emit(event);
  }

  protected restoreTooltip(rank: number): void {
    if (this.dismissedTooltipRank() === rank) {
      this.dismissedTooltipRank.set(null);
    }
  }

  private buildMarkers(): TimelineMarker[] {
    const startYear = this.startYear();
    const endYear = this.endYear();
    const events = this.continent().events;
    const positions = events.map((event) =>
      Math.min(96, Math.max(4, eventTimelinePercent(event, startYear, endYear))),
    );
    const lanes = assignTimelineLanes(positions);

    return events.map((event, index) => ({
      event,
      left: positions[index] ?? 4,
      lane: lanes[index] ?? 0,
    }));
  }

  private formatYear(year: number): string {
    return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`;
  }
}
