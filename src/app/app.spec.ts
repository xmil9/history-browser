import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { App } from './app';
import { EventMap } from './event-map/event-map';
import { HistorySearchResponse } from './models/history.models';

const sampleResponse: HistorySearchResponse = {
  startYear: 1914,
  endYear: 1918,
  eventCount: 10,
  topic: null,
  periodLabel: '1914 CE – 1918 CE',
  continents: [
    {
      id: 'europe',
      name: 'Europe',
      events: [
        {
          rank: 1,
          year: 1914,
          month: 7,
          day: 28,
          yearLabel: 'July 28, 1914 CE',
          title: 'Outbreak of World War I',
          summary: 'War begins in Europe.',
          location: 'Europe',
          latitude: 50.8503,
          longitude: 4.3517,
        },
      ],
    },
  ],
};

function fillPeriod(compiled: HTMLElement): void {
  const startInput = compiled.querySelector('input[name="startYear"]') as HTMLInputElement;
  const endInput = compiled.querySelector('input[name="endYear"]') as HTMLInputElement;
  startInput.value = '1914';
  startInput.dispatchEvent(new Event('input'));
  endInput.value = '1918';
  endInput.dispatchEvent(new Event('input'));
}

describe('App', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the history browser title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('History Browser');
  });

  it('should omit suggested time periods and keep Find events after the form fields', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const form = compiled.querySelector('.search-form');
    const fields = [...(form?.querySelectorAll('.event-count, .topic-field, .search-submit') ?? [])].map(
      (element) => element.className,
    );

    expect(compiled.querySelector('.presets')).toBeNull();
    expect(compiled.textContent).not.toContain('World War II');
    expect(form?.lastElementChild?.className).toContain('search-submit');
    expect(fields.indexOf('topic-field')).toBeLessThan(fields.indexOf('event-count'));
    expect(fields.indexOf('event-count')).toBeLessThan(fields.indexOf('search-submit'));
  });

  it('should start with blank optional year fields', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    const startInput = compiled.querySelector('input[name="startYear"]') as HTMLInputElement;
    const endInput = compiled.querySelector('input[name="endYear"]') as HTMLInputElement;
    expect(startInput.value).toBe('');
    expect(endInput.value).toBe('');
    expect(startInput.placeholder).toBe('Optional');
    expect(endInput.placeholder).toBe('Optional');
  });

  it('should let the user choose how many events to gather, up to 50', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fillPeriod(compiled);
    await fixture.whenStable();

    const input = compiled.querySelector('input[name="eventCount"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.value).toBe('10');
    expect(input.min).toBe('1');
    expect(input.max).toBe('50');
    expect(compiled.textContent).toContain('Per continent, up to 50');

    input.value = '5';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    const request = httpMock.expectOne('/api/events');
    expect(request.request.body.eventCount).toBe(5);
    expect(request.request.body.topic).toBeNull();
    request.flush({ ...sampleResponse, eventCount: 5 });
    await fixture.whenStable();

    expect(compiled.textContent).toContain('5 leading events on each continent');
  });

  it('should allow blank start and end years when a topic is given', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    const startInput = compiled.querySelector('input[name="startYear"]') as HTMLInputElement;
    const endInput = compiled.querySelector('input[name="endYear"]') as HTMLInputElement;
    const topicInput = compiled.querySelector('input[name="topic"]') as HTMLInputElement;
    expect(startInput.required).toBe(false);
    expect(endInput.required).toBe(false);
    expect(startInput.value).toBe('');
    expect(endInput.value).toBe('');

    topicInput.value = 'aviation';
    topicInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    const request = httpMock.expectOne('/api/events');
    expect(request.request.body.startYear).toBeNull();
    expect(request.request.body.endYear).toBeNull();
    expect(request.request.body.topic).toBe('aviation');
    request.flush({
      ...sampleResponse,
      startYear: null,
      endYear: null,
      topic: 'aviation',
      periodLabel: 'All years',
    });
    await fixture.whenStable();

    expect(compiled.textContent).toContain('All years');
    expect(compiled.textContent).toContain('Leading events related to aviation');
    expect(compiled.querySelector('.tick.start')?.textContent).toContain('1914 CE');
    expect(compiled.querySelectorAll('.tick').length).toBe(1);
  });

  it('should reject a search with no years and no topic', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    const startInput = compiled.querySelector('input[name="startYear"]') as HTMLInputElement;
    const endInput = compiled.querySelector('input[name="endYear"]') as HTMLInputElement;
    expect(startInput.value).toBe('');
    expect(endInput.value).toBe('');

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    httpMock.expectNone('/api/events');
    expect(compiled.querySelector('.status.error')?.textContent).toContain(
      'Enter a start year, an end year, or a topic.',
    );
  });

  it('should send an optional topic with the search', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    const input = compiled.querySelector('input[name="topic"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.value).toBe('');

    fillPeriod(compiled);
    input.value = 'aviation';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    const request = httpMock.expectOne('/api/events');
    expect(request.request.body.topic).toBe('aviation');
    request.flush({ ...sampleResponse, eventCount: 5, topic: 'aviation' });
    await fixture.whenStable();

    expect(compiled.textContent).toContain('Leading events related to aviation');
  });

  it('should reject an event count above 50', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    fillPeriod(compiled);
    const input = compiled.querySelector('input[name="eventCount"]') as HTMLInputElement;
    input.value = '51';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    httpMock.expectNone('/api/events');
    expect(compiled.querySelector('.status.error')?.textContent).toContain(
      'Enter a whole number of events from 1 to 50.',
    );
  });

  it('should show a loading indicator and clear previous results while gathering events', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fillPeriod(compiled);
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    const firstRequest = httpMock.expectOne('/api/events');
    expect(firstRequest.request.body.eventCount).toBe(10);
    expect(firstRequest.request.body.topic).toBeNull();
    firstRequest.flush(sampleResponse);
    await fixture.whenStable();

    expect(compiled.querySelector('.results')).toBeTruthy();
    expect(compiled.textContent).toContain('Outbreak of World War I');

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(compiled.querySelector('.results')).toBeNull();
    expect(compiled.textContent).not.toContain('Outbreak of World War I');
    expect(compiled.querySelector('.loading-indicator')?.textContent).toContain('Processing');

    httpMock.expectOne('/api/events').flush(sampleResponse);
    await fixture.whenStable();

    expect(compiled.querySelector('.loading-indicator')).toBeNull();
    expect(compiled.querySelector('.results')).toBeTruthy();
  });

  it('should show month and day when available and sort the list by full date', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fillPeriod(compiled);
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    httpMock.expectOne('/api/events').flush({
      ...sampleResponse,
      continents: [
        {
          id: 'europe',
          name: 'Europe',
          events: [
            {
              rank: 1,
              year: 1914,
              month: 8,
              day: 4,
              yearLabel: 'August 4, 1914 CE',
              title: 'Britain declares war',
              summary: 'Britain enters the war.',
              location: 'London',
              latitude: 51.5074,
              longitude: -0.1278,
            },
            {
              rank: 2,
              year: 1914,
              month: 6,
              day: 28,
              yearLabel: 'June 28, 1914 CE',
              title: 'Assassination of Archduke Franz Ferdinand',
              summary: 'The archduke is assassinated in Sarajevo.',
              location: 'Sarajevo',
              latitude: 43.8563,
              longitude: 18.4131,
            },
            {
              rank: 3,
              year: 1914,
              month: null,
              day: null,
              yearLabel: '1914 CE',
              title: 'Year-only event',
              summary: 'Only the year is known.',
              location: 'Europe',
              latitude: null,
              longitude: null,
            },
          ],
        },
      ],
    });
    await fixture.whenStable();

    const titles = [...compiled.querySelectorAll('.event-item strong')].map(
      (element) => element.textContent,
    );
    const dates = [...compiled.querySelectorAll('.event-meta span:first-child')].map(
      (element) => element.textContent,
    );

    expect(titles).toEqual([
      'Year-only event',
      'Assassination of Archduke Franz Ferdinand',
      'Britain declares war',
    ]);
    expect(dates).toEqual(['1914 CE', 'June 28, 1914 CE', 'August 4, 1914 CE']);
  });

  it('should show the events on a map after a search', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fillPeriod(compiled);
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    httpMock.expectOne('/api/events').flush(sampleResponse);
    await fixture.whenStable();

    expect(compiled.querySelector('.event-map')).toBeTruthy();
    expect(compiled.querySelector('.event-map-canvas')).toBeTruthy();
    expect(compiled.querySelector('.event-map-header h3')?.textContent).toContain('Map');
    expect(compiled.querySelector('.event-map h3')).toBeNull();
    expect(compiled.querySelector('.timelines-header h3')?.textContent).toContain('Timelines');
    expect(compiled.querySelector('.event-list-header h3')?.textContent).toContain('Events');
    expect(compiled.querySelector('.event-list h3')).toBeNull();
    expect(getComputedStyle(compiled.querySelector('.event-list') as HTMLElement).overflow).toBe(
      'auto',
    );
    expect(compiled.textContent).toContain('1 event');
  });

  it('should keep the page still when an event is selected on the map', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fillPeriod(compiled);
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    httpMock.expectOne('/api/events').flush(sampleResponse);
    await fixture.whenStable();

    HTMLElement.prototype.scrollIntoView = () => undefined;
    const scrollIntoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    const map = fixture.debugElement.query(By.directive(EventMap)).componentInstance as EventMap;
    map.eventSelected.emit({
      ...sampleResponse.continents[0].events[0],
      continentId: 'europe',
      continentName: 'Europe',
    });
    await fixture.whenStable();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    expect(compiled.querySelector('.event-item.selected strong')?.textContent).toContain(
      'Outbreak of World War I',
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
    scrollIntoView.mockRestore();
  });

  it('should open the map overlay only when the event is chosen on the map', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fillPeriod(compiled);
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    httpMock.expectOne('/api/events').flush(sampleResponse);
    await fixture.whenStable();

    (compiled.querySelector('.event-item') as HTMLButtonElement).click();
    await fixture.whenStable();

    const map = fixture.debugElement.query(By.directive(EventMap)).componentInstance as EventMap;
    expect(map.selectedKey()).toBe('europe:1');
    expect(map.popupKey()).toBeNull();
    expect(compiled.querySelector('.leaflet-popup')).toBeNull();

    map.eventSelected.emit({
      ...sampleResponse.continents[0].events[0],
      continentId: 'europe',
      continentName: 'Europe',
    });
    await fixture.whenStable();

    expect(map.popupKey()).toBe('europe:1');
  });

  it('should hide a continent’s events from the map, timeline, and list when its checkbox is unchecked', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fillPeriod(compiled);
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    httpMock.expectOne('/api/events').flush({
      ...sampleResponse,
      continents: [
        sampleResponse.continents[0],
        {
          id: 'africa',
          name: 'Africa',
          events: [
            {
              rank: 1,
              year: 1914,
              month: 12,
              day: 18,
              yearLabel: 'December 18, 1914 CE',
              title: 'British Protectorate Declared Over Egypt',
              summary: 'Britain ends nominal Ottoman rule in Egypt.',
              location: 'Cairo',
              latitude: 30.0444,
              longitude: 31.2357,
            },
          ],
        },
      ],
    });
    await fixture.whenStable();

    expect(compiled.querySelector('select[name="listFilter"]')).toBeNull();
    expect(compiled.textContent).not.toContain('Show All events');
    expect(compiled.querySelectorAll('.event-item').length).toBe(2);
    expect(compiled.querySelectorAll('.marker').length).toBe(2);

    const europeCheckbox = compiled.querySelector(
      '.timeline-card[data-continent="europe"] .timeline-toggle input',
    ) as HTMLInputElement;
    europeCheckbox.checked = false;
    europeCheckbox.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    const map = fixture.debugElement.query(By.directive(EventMap)).componentInstance as EventMap;
    expect(compiled.querySelector('.timeline-card[data-continent="europe"]')).toBeTruthy();
    expect(compiled.querySelectorAll('.timeline-card[data-continent="europe"] .marker').length).toBe(0);
    expect(compiled.querySelectorAll('.timeline-card[data-continent="africa"] .marker').length).toBe(1);
    expect([...compiled.querySelectorAll('.event-item strong')].map((element) => element.textContent)).toEqual([
      'British Protectorate Declared Over Egypt',
    ]);
    expect(map.events().map((event) => event.title)).toEqual(['British Protectorate Declared Over Egypt']);
    expect(compiled.querySelector('.timeline-card[data-continent="europe"]')?.textContent).toContain(
      '1 events',
    );

    europeCheckbox.checked = true;
    europeCheckbox.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(compiled.querySelectorAll('.event-item').length).toBe(2);
    expect(compiled.querySelectorAll('.marker').length).toBe(2);
    expect(map.events().map((event) => event.title)).toEqual([
      'Outbreak of World War I',
      'British Protectorate Declared Over Egypt',
    ]);
  });
});
