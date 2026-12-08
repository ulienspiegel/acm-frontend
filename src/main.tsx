import { StrictMode, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { ConcertMap } from './ConcertMap';
import { calendarDate, coordinates, followingYear, searchConcerts, SearchError, type Concert } from './concerts';
import './styles.css';

const noConcerts: Concert[] = [];
const issueLabels: Record<string, string> = {
  truncated: 'result limit reached',
  timeout: 'search timed out',
  rate_limited: 'provider request limit reached',
  unavailable: 'provider unavailable',
};

function Issues({ issues }: { issues: { provider: string; artist: string; code: string }[] }) {
  if (!issues.length) return null;
  return (
    <aside className="notice" role="status">
      <strong>Some artist searches could not be completed.</strong>
      <ul>
        {issues.map(({ provider, artist, code }) => (
          <li key={JSON.stringify([provider, artist, code])}>{artist} ({provider}): {issueLabels[code] ?? code}</li>
        ))}
      </ul>
    </aside>
  );
}

function eventDate(concert: Concert) {
  const date = new Date(`${concert.localDate}T00:00:00Z`);
  const formatted = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
  return concert.localTime ? `${formatted} · ${concert.localTime.slice(0, 5)} local time` : formatted;
}

function App() {
  const [artistText, setArtistText] = useState('');
  const [from, setFrom] = useState(() => calendarDate(new Date()));
  const [to, setTo] = useState(() => followingYear(from));
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof searchConcerts>> | null>(null);
  const [error, setError] = useState<SearchError | null>(null);
  const [selection, setSelection] = useState<{ indices: number[]; fromList: boolean } | null>(null);
  const [view, setView] = useState<'map' | 'list'>('map');
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const selectionTrigger = useRef<HTMLButtonElement>(null);
  const concerts = result?.concerts ?? noConcerts;

  const selectVenue = useCallback((indices: number[], trigger: HTMLButtonElement) => {
    selectionTrigger.current = trigger;
    setSelection({ indices, fromList: false });
  }, []);

  useEffect(() => {
    if (selection) detailHeading.current?.focus();
  }, [selection]);

  function switchView(next: 'map' | 'list') {
    if (next !== view) setSelection(null);
    setView(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const artists = artistText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const fields: Record<string, string[]> = {};
    if (artists.length === 0) {
      fields.artists = ['Enter 1–10 unique artist names, up to 200 characters each.'];
    }
    const isoDate = /^\d{4}-\d{2}-\d{2}$/;
    if (!isoDate.test(from) || !isoDate.test(to) || to < from ||
        (!from.startsWith('9999-') && to > followingYear(from))) {
      fields.dates = ['Choose an inclusive date range of up to 12 calendar months.'];
    }
    if (Object.keys(fields).length) {
      setError(new SearchError('Check your search inputs.', [], fields));
      return;
    }

    setError(null);
    setLoading(true);
    setResult(null);
    setSelection(null);
    try {
      setResult(await searchConcerts({ artists, from, to }));
    } catch (failure) {
      setError(failure instanceof SearchError
        ? failure
        : new SearchError('Could not reach the concert search API. Check that the local backend is running and try again.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <h1>Amazing Concert Map</h1>
        <p>Find concerts across Europe by artist and date.</p>
      </header>
      <form onSubmit={submit} noValidate>
        <label className="artists">
          Artists
          <textarea value={artistText} onChange={event => setArtistText(event.target.value)} rows={3}
            placeholder="One artist per line" aria-describedby="artist-help artist-errors"
            aria-invalid={Boolean(error?.fields.artists)} />
          <small id="artist-help">Enter up to 10 unique artists, one per line.</small>
          <span id="artist-errors" className="error">{error?.fields.artists?.join(' ')}</span>
        </label>
        <label>
          From
          <input type="date" value={from} max="9999-12-31" onChange={event => setFrom(event.target.value)}
            aria-describedby="date-errors" aria-invalid={Boolean(error?.fields.dates)} />
        </label>
        <label>
          To
          <input type="date" value={to} max="9999-12-31" onChange={event => setTo(event.target.value)}
            aria-describedby="date-errors" aria-invalid={Boolean(error?.fields.dates)} />
        </label>
        <button className="submit" disabled={loading}>{loading ? 'Searching…' : 'Search concerts'}</button>
        <span id="date-errors" className="error date-errors">{error?.fields.dates?.join(' ')}</span>
      </form>

      {error && <p className="error" role="alert">{error.message}</p>}
      <Issues issues={error?.issues.length ? error.issues : result?.sourceIssues ?? []} />

      <section aria-label="Concert results">
        <p role="status">
          {loading && 'Searching for concerts…'}
          {result && (concerts.length > 0
            ? `${concerts.length} ${concerts.length === 1 ? 'concert' : 'concerts'} found.`
            : result.sourceIssues.length
              ? 'No concerts returned. The search was incomplete.'
              : 'No concerts found for these artists and dates.')}
        </p>
        <div className="view-switch" role="group" aria-label="Results view">
          <button type="button" aria-pressed={view === 'map'} onClick={() => switchView('map')}>Map</button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => switchView('list')}>List</button>
        </div>
        {selection && (
          <section className="detail" aria-labelledby="selected-concerts">
            <h2 id="selected-concerts" ref={detailHeading} tabIndex={-1}>
              {selection.indices.length === 1 ? 'Selected concert' : 'Concerts at this location'}
            </h2>
            {selection.indices.map(index => {
              const concert = concerts[index];
              return (
                <article key={index}>
                  <h3>{concert.name}</h3>
                  <p>{concert.matchedArtists.join(', ')} · {concert.venue}, {concert.city}, {concert.countryCode}</p>
                  <p>{eventDate(concert)}{!coordinates(concert) && ' · Map location unavailable'}</p>
                  {concert.sources.map(source => (
                    <a key={`${source.provider}:${source.providerEventId}`} href={source.url}
                      target="_blank" rel="noopener noreferrer">Tickets via {source.provider} (opens in a new tab)</a>
                  ))}
                </article>
              );
            })}
            <button type="button" onClick={() => selectionTrigger.current?.focus()}>Back to selected result</button>
          </section>
        )}
        <div className={`results show-${view}`}>
          <div className="map-panel">
            <ConcertMap concerts={concerts} selected={selection?.fromList ? selection.indices[0] : null}
              onSelect={selectVenue} />
          </div>
          <div className="list-panel">
            <h2>Concerts</h2>
            {!concerts.length && <p>Concerts from your search will appear here.</p>}
            <ol>
              {concerts.map((concert, index) => (
                <li key={`${concert.sources[0].provider}:${concert.sources[0].providerEventId}`}>
                  <button type="button" aria-pressed={selection?.indices.includes(index) ?? false}
                    onClick={event => {
                      selectionTrigger.current = event.currentTarget;
                      setSelection({ indices: [index], fromList: true });
                    }}>
                    <strong>{concert.name}</strong>
                    <span>{concert.matchedArtists.join(', ')}</span>
                    <span>{concert.venue}, {concert.city}, {concert.countryCode}</span>
                    <span>{eventDate(concert)}{!coordinates(concert) && ' · No map pin'}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
