import { expect, test, type Page } from '@playwright/test';
import type { Concert } from '../src/concerts';

const searchPath = '**/api/concerts/search';
const stylePath = '**/test-map-style.json';
const empty = { concerts: [], sourceIssues: [] };
const issue = { artist: 'Muse', provider: 'ticketmaster', code: 'timeout' };
const london: Concert = {
  name: 'London matinee',
  matchedArtists: ['Muse'],
  venue: 'The O2',
  city: 'London',
  countryCode: 'GB',
  localDate: '2027-01-02',
  localTime: '15:00:00',
  longitude: 0.003,
  latitude: 51.503,
  sources: [{ provider: 'ticketmaster', providerEventId: 'matinee', url: 'https://example.test/matinee' }],
};
const evening: Concert = {
  ...london,
  name: 'London evening',
  localTime: '19:30:00',
  sources: [{ provider: 'ticketmaster', providerEventId: 'evening', url: 'https://example.test/evening' }],
};
const unmapped: Concert = {
  ...london,
  name: 'Unmapped concert',
  localDate: '2027-01-03',
  localTime: null,
  longitude: null,
  latitude: null,
  sources: [{ provider: 'ticketmaster', providerEventId: 'unmapped', url: 'https://example.test/unmapped' }],
};

async function fillSearch(page: Page, artists = 'Muse', from = '2027-01-01', to = '2027-12-31') {
  await page.getByRole('textbox', { name: /Artists/ }).fill(artists);
  await page.getByLabel('From', { exact: true }).fill(from);
  await page.getByLabel('To', { exact: true }).fill(to);
}

function searchButton(page: Page) {
  return page.getByRole('button', { name: 'Search concerts' });
}

test.beforeEach(async ({ page }) => {
  await page.route(stylePath, route => route.fulfill({
    json: {
      version: 8,
      sources: {},
      layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eeeeee' } }],
    },
  }));
});

test('shows every concert at a shared map pin and lets keyboard users reach tickets and return', async ({ page }) => {
  await page.route(searchPath, route => route.fulfill({ json: { ...empty, concerts: [london, evening, unmapped] } }));
  await page.goto('/');
  await fillSearch(page);
  await searchButton(page).click();

  const map = page.getByRole('region', { name: 'Concert map' });
  const pin = map.getByRole('button', { name: 'Show 2 concerts at The O2' });
  await expect(map.locator('.venue-pin')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toHaveText([
    /London matinee.*15:00 local time/,
    /London evening.*19:30 local time/,
    /Unmapped concert.*No map pin/,
  ]);
  await pin.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Concerts at this location' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'London evening' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /Tickets via/ }).first()).toBeFocused();
  await expect(page.getByRole('link', { name: /Tickets via/ }).nth(1)).toHaveAttribute('href', evening.sources[0].url);
  await page.getByRole('button', { name: 'Back to selected result' }).click();
  await expect(pin).toBeFocused();
});

test('keeps the mobile list and concert details usable when the map fails', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(stylePath, route => route.fulfill({ status: 503 }));
  await page.route(searchPath, route => route.fulfill({ json: { ...empty, concerts: [unmapped] } }));
  await page.goto('/');
  await fillSearch(page);
  await searchButton(page).click();
  await expect(page.getByText('Some map content could not load.', { exact: false })).toBeVisible();
  const event = page.getByRole('button', { name: /Unmapped concert/ });
  await expect(event).toBeHidden();

  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Concert map' })).toBeHidden();
  await event.click();
  await expect(page.getByRole('heading', { name: 'Selected concert' })).toBeFocused();
  await expect(page.getByText('Map location unavailable', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Back to selected result' }).click();
  await expect(event).toBeFocused();
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(event).toBeHidden();
});

test('shows loading and a complete empty result and leaves name normalization to the API', async ({ page }) => {
  const artists = ['ΟΣ', 'οσ', 'K', 'K', 'Muse', 'Radiohead', 'Blur', 'Pulp', 'Suede', 'Oasis', 'Metric'];
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(searchPath, async route => {
    await pending;
    await route.fulfill({ json: empty });
  });
  await page.goto('/');
  await fillSearch(page, ` ${artists.join('\n\n')} `);
  const request = page.waitForRequest(request => request.url().endsWith('/api/concerts/search'));
  await searchButton(page).click();
  try {
    const sent = await request;
    expect(sent.method()).toBe('POST');
    expect(sent.postDataJSON()).toEqual({ artists, from: '2027-01-01', to: '2027-12-31' });
    await expect(page.getByRole('button', { name: 'Searching…' })).toBeDisabled();
  } finally {
    release();
  }
  await expect(page.getByText('No concerts found for these artists and dates.')).toBeVisible();
});

for (const concerts of [[london], []]) {
  test(`shows an incomplete search ${concerts.length ? 'with results' : 'without results'}`, async ({ page }) => {
    await page.route(searchPath, route => route.fulfill({ json: { concerts, sourceIssues: [issue] } }));
    await page.goto('/');
    await fillSearch(page);
    await searchButton(page).click();
    await expect(page.getByText('Muse (ticketmaster): search timed out')).toBeVisible();
    await expect(page.getByText(concerts.length
      ? '1 concert found.'
      : 'No concerts returned. The search was incomplete.')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'London matinee' })).toHaveCount(concerts.length);
  });
}

test('displays backend validation errors and allows retry after a provider failure', async ({ page }) => {
  const replies = [
    { status: 400, json: { errors: { artists: ['Provide 1–10 unique artist names.'] } } },
    { status: 503, json: { sourceIssues: [issue] } },
    { status: 200, json: empty },
  ];
  await page.route(searchPath, async route => {
    const reply = replies.shift();
    if (!reply) throw new Error('Unexpected extra search request');
    await route.fulfill(reply);
  });
  await page.goto('/');
  await fillSearch(page);
  await searchButton(page).click();
  await expect(page.getByText('Provide 1–10 unique artist names.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: /Artists/ })).toHaveAttribute('aria-invalid', 'true');
  await searchButton(page).click();
  await expect(page.getByRole('alert')).toHaveText('Concert search is unavailable. Try again.');
  await expect(page.getByText('Muse (ticketmaster): search timed out')).toBeVisible();
  await searchButton(page).click();
  await expect(page.getByText('No concerts found for these artists and dates.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('clamps a leap-day default and permits a same-day search', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2028-02-29T12:00:00'));
  await page.route(searchPath, route => route.fulfill({ json: empty }));
  await page.goto('/');
  await expect(page.getByLabel('From', { exact: true })).toHaveValue('2028-02-29');
  await expect(page.getByLabel('To', { exact: true })).toHaveValue('2029-02-28');

  await fillSearch(page, 'Muse', '2028-02-29', '2029-03-01');
  await searchButton(page).click();
  await expect(page.getByText('Choose an inclusive date range of up to 12 calendar months.')).toBeVisible();

  await fillSearch(page, 'Muse', '2028-02-29', '2028-02-29');
  const request = page.waitForRequest(request => request.url().endsWith('/api/concerts/search'));
  await searchButton(page).click();
  expect((await request).postDataJSON()).toEqual({ artists: ['Muse'], from: '2028-02-29', to: '2028-02-29' });
  await expect(page.getByText('No concerts found for these artists and dates.')).toBeVisible();
});
