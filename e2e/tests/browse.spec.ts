import { test, expect } from '@playwright/test';

// Part B: logged out. Other tests create events while these run,
// so never count "all events": look for the seeded events by name.
// Remove .fixme when you start a test.

test('B1: the category filter shows only sport events', async ({ page }) => {
  // Choose "Sport" in the Category select (role combobox).
  // Expect exactly one card (role article) containing Football Friday,
  // and the Git Workshop link hidden.
  await page.goto('/');

  await page.getByRole('combobox', { name: 'Category'}).selectOption('sport');
  await expect(page.getByText('Football Friday')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Git Workshop'})).toBeHidden();
});

test('B2: a search with no match says so', async ({ page }) => {
  // Search for something no event has. Expect "No events match your search." and 0 cards.
  await page.goto('/');
  
  await page.getByRole('searchbox', { name: 'Search'}).fill('Life is a lie');
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByText('No events match your search.')).toBeVisible();
});

test('B3: a full event cannot be booked', async ({ page }) => {
  // Open Football Friday from the list (22 of 22 seats taken).
  // Expect its heading, "This event is full." and no "Log in to book" link.
  await page.goto('/');

  await page.getByRole('searchbox', { name: 'Search'}).fill('Football Friday');
  await page.getByRole('link', { name: 'Football Friday' }).click();
  await expect(page.getByRole('heading', {name: 'Football Friday'})).toBeVisible();
  await expect(page.getByText('This event is full.')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Log in to book'})).not.toBeVisible();
});

test('B4: unknown pages and unknown events show a message', async ({ page }) => {
  // 1. /this/page/does/not/exist: heading "Page not found"; "Back to events" goes to /
  // 2. /events/99999: an alert containing "Event 99999 not found"
  await page.goto('/this/page/does/not/exist');

  await expect(page.getByRole('heading', {name:'Page not found'})).toBeVisible();
  await expect(page.getByRole('link', {name:'Back to events'})).toBeVisible();
  
  await page.getByRole('link', {name: 'Back to events'}).click();
  await expect(page).toHaveURL('/');
});
