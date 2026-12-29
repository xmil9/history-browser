import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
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
          yearLabel: '1914 CE',
          title: 'Outbreak of World War I',
          summary: 'War begins in Europe.',
          location: 'Europe',
        },
      ],
    },
  ],
};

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
    const fields = [...(form?.children ?? [])].map((element) => element.className);

    expect(compiled.querySelector('.presets')).toBeNull();
    expect(compiled.textContent).not.toContain('World War II');
    expect(fields.at(-1)).toContain('search-submit');
    expect(fields.indexOf('event-count')).toBeLessThan(fields.indexOf('topic-field'));
  });

  it('should let the user choose how many events to gather, up to 50', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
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

  it('should send an optional topic with the search', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    const input = compiled.querySelector('input[name="topic"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.value).toBe('');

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
});
