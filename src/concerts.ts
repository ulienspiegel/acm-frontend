export interface ConcertQuery {
  artists: string[];
  from: string;
  to: string;
}

export interface Concert {
  name: string;
  matchedArtists: string[];
  venue: string;
  city: string;
  countryCode: string;
  localDate: string;
  localTime: string | null;
  latitude: number | null;
  longitude: number | null;
  sources: { provider: string; providerEventId: string; url: string }[];
}

interface SourceIssue {
  provider: string;
  artist: string;
  code: string;
}

interface SearchResponse {
  concerts: Concert[];
  sourceIssues: SourceIssue[];
}

export class SearchError extends Error {
  constructor(
    message: string,
    readonly issues: SourceIssue[] = [],
    readonly fields: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

export async function searchConcerts(query: ConcertQuery): Promise<SearchResponse> {
  const response = await fetch('/api/concerts/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(query),
  });
  if (response.ok) return response.json();

  const problem = await response.json().catch(() => null);
  if (response.status === 400) {
    throw new SearchError('Check your search inputs.', [], problem?.errors);
  }
  throw new SearchError('Concert search is unavailable. Try again.', problem?.sourceIssues);
}

export function calendarDate(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function followingYear(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const endOfMonth = new Date(2000, 0, 1);
  endOfMonth.setFullYear(year + 1, month, 0);
  const end = new Date(endOfMonth);
  end.setDate(Math.min(day, endOfMonth.getDate()));
  return calendarDate(end);
}

export function coordinates(concert: Concert): [number, number] | null {
  const { longitude, latitude } = concert;
  if (longitude == null || latitude == null ||
      !Number.isFinite(longitude) || !Number.isFinite(latitude) ||
      Math.abs(longitude) > 180 || Math.abs(latitude) > 90) return null;
  return [longitude, latitude];
}
