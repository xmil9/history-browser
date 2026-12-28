import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { HistorySearchResponse } from './models/history.models';

const sampleResponse: HistorySearchResponse = {
  startYear: 1914,
  endYear: 1918,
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

  it('should show a loading indicator and clear previous results while gathering events', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    httpMock.expectOne('/api/events').flush(sampleResponse);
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
