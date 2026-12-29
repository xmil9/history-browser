import { assignTimelineLanes, compareEventDates, eventTimelinePercent } from './event-date';

describe('event dates', () => {
  it('should sort by year, then month, then day', () => {
    const events = [
      { year: 1914, month: 8, day: 4 },
      { year: 1914, month: null, day: null },
      { year: 1914, month: 6, day: 28 },
      { year: 1915, month: 1, day: 1 },
    ];

    expect([...events].sort(compareEventDates)).toEqual([
      { year: 1914, month: null, day: null },
      { year: 1914, month: 6, day: 28 },
      { year: 1914, month: 8, day: 4 },
      { year: 1915, month: 1, day: 1 },
    ]);
  });

  it('should place later dates further along the timeline', () => {
    const june = eventTimelinePercent({ year: 1914, month: 6, day: 28 }, 1914, 1918);
    const august = eventTimelinePercent({ year: 1914, month: 8, day: 4 }, 1914, 1918);
    const laterYear = eventTimelinePercent({ year: 1915, month: 1, day: 1 }, 1914, 1918);

    expect(june).toBeLessThan(august);
    expect(august).toBeLessThan(laterYear);
  });

  it('should stack markers that would overlap', () => {
    expect(assignTimelineLanes([10, 11, 40])).toEqual([0, 1, 0]);
  });
});
