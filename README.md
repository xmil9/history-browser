# History Browser

Search a time period and list the most important events in Europe, North America, South America, Asia, Africa, and Australia. You can choose how many events to gather for each continent, up to 50, and optionally limit the search to a topic. Start and end years are optional; a blank year leaves that side of the period open.

The Angular frontend talks to a local API. The API reads `GEMINI_API_KEY` from `.env` and asks Gemini for the events.

## Setup

```bash
npm install
copy .env.example .env
```

Put a Gemini API key from [Google AI Studio](https://aistudio.google.com/) in `.env`:

```
GEMINI_API_KEY=your_key_here
```

Then start both the API and the Angular app:

```bash
npm start
```

Open [http://localhost:4200](http://localhost:4200).

## Scripts

- `npm start` — runs the Express API and Angular together
- `npm run start:app` — Angular dev server only
- `npm run start:api` — API server only
- `npm run build` — production Angular build

Years can be BCE or CE, and either year can be left blank. If both years are blank, a topic is required. Event count is per continent and must be between 1 and 50. A topic is optional; when given, returned events relate to that topic. When a month or day is known, it is included on the event and used to order the list and timelines. Each event also includes map coordinates when they can be determined, and the results appear on a Leaflet map as well as on the timelines and list. The API stores the Gemini key on the server and never sends it to the browser.
