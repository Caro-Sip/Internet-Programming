import { test, expect } from '../fixtures';
import { API_URL, STATE, WEB_URL } from '../test-env';

test('E1: a slow API shows "Loading..." first', async ({ page }) => {
  // page.route(`${API_URL}/events`, ...): wait 1.5 s, then route.continue().
  // Expect the status "Loading...", then the Git Workshop link, then no status.
  
  await page.route(`${API_URL}/events`, async (route) => {
    if(route.request().method() === 'GET'){
      await new Promise((resolve) => setTimeout(resolve,1500));
    }
    await route.continue();
  })

  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Loading...');
  await expect(page.getByRole('link', {name: 'Git Workshop'})).toBeVisible();
  await expect(page.getByRole('status')).toBeHidden();
});

test.describe('as a student', () => {
  test.use({ storageState: STATE.student });

  test('E2: the API error of a booking is shown on the page', async ({ page, createEvent }) => {
    // Answer POST /events/:id/bookings yourself with route.fulfill:
    //   status 409, json { statusCode: 409, message: 'Only 1 seat(s) left', error: 'Conflict' }
    // Expect that alert on the page, and the Book button enabled again.
    const event = await createEvent();

    await page.route(`${API_URL}/events/${event.id}/bookings`, async (route) => {
      if(route.request().method() === 'POST'){
        await route.fulfill({status: 409, json: { statusCode: 409, message: 'Only 1 seat(s) left', error: 'Conflict' }});
      }
      else{
        await route.continue();
      }
    })

    await page.goto('/events/' + event.id);
    await page.getByLabel('Seats').fill('2');
    await page.getByRole('button', {name: 'book'}).click()
    await expect(page.getByRole('alert')).toContainText('Only 1 seat(s) left');
    await expect(page.getByRole('button', {name: 'book'})).toBeEnabled();
  });
});

test.describe('with an expired token', () => {
  // E3: give this describe a storageState written by hand (an object, not a file):
  // origin WEB_URL, localStorage campus-events-token = 'expired.token.value'
  test.use({storageState: {
    cookies: [],
    origins: [{
      origin:WEB_URL,
      localStorage:[{name:
        'campus-events-token',
        value: 'expired.token.value'
      }]
    }]
  }})
  test('E3: the app logs you out instead of breaking', async ({ page }) => {
    // Wait for the response of GET /auth/me (page.waitForResponse) and expect 401.
    // Expect the "Log in" link, the event list, and no token left in localStorage
    // (page.evaluate(() => localStorage.getItem('campus-events-token'))).
    const me = page.waitForResponse(`${API_URL}/auth/me`);
    await page.goto('/');
    const res = await me;
    expect(res.status()).toBe(401);
    await expect(page.getByText('Log in')).toBeVisible();
    await expect(page.getByRole('link', {name: 'Git Workshop'})).toBeVisible();
    await expect(await page.evaluate(() => localStorage.getItem('campus-events-token'))).toBe(null);
  });
});
