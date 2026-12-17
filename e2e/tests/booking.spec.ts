import { create } from 'node:domain';
import { test, expect } from '../fixtures';
import { STATE } from '../test-env';

// Part D: every test starts logged in as Dara (needs C5)
// and gets its own event from the createEvent fixture (see fixtures.ts):
//   const event = await createEvent({ capacity: 5 });
test.use({ storageState: STATE.student });

test('D1: a student books seats and sees them in My bookings', async ({ page, createEvent }) => {
  // Event with 5 seats. Book 2 on its page. Expect /my-bookings and a list item
  // with the event's title that says "2 seats".
  const event = await createEvent({ capacity: 5});
  await page.goto('/');

  await page.getByText(event.title).click();
  await page.getByLabel('Seats').fill('2');

  await page.getByRole('button', {name: 'Book'}).click();
  await expect(page).toHaveURL('/my-bookings');

  const bookingRow = page.getByRole('listitem').filter({hasText: event.title});
  await expect(bookingRow).toBeVisible();
  await expect(bookingRow).toContainText('2 seats');
});

test('D2: cancelling a booking asks first, then gives the seats back', async ({ page, createEvent, organiserApi }) => {
  // Book 3 seats through the UI, then cancel them on My bookings.
  // The app asks with confirm(): handle the dialog (check its message, then accept).
  // Expect the row to disappear, and the API (organiserApi.get) to say booked: 0.
  const event = await createEvent();

  await page.goto('/');
  await page.getByText(event.title).click();
  await page.getByLabel('Seats').fill('3');
  await page.getByRole('button', {name: 'Book'}).click();

  const bookingRow = page.getByRole('listitem').filter({hasText: event.title});
  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toContain(`Cancel 3 seat(s) for ${event.title}?`);
    await dialog.accept();
  })
  await bookingRow.getByRole('button', {name: 'cancel'}).click();
  await expect(bookingRow).toBeHidden();
  // await page.getByRole('alert', alert () =>)

  const res = await organiserApi.get(`/events/${event.id}`);
  const updated = await res.json();
  expect(updated.booked).toBe(0);
});

test('D3: asking for more seats than are left shows an error and books nothing', async ({ page, createEvent }) => {
  // Event with 3 seats. Ask for 4. Expect "You can book at most 3 seats.",
  // the same URL, and no POST to /events/:id/bookings.
  const event = await createEvent({capacity:3});
  const apiReq: string[] = [];

  await page.goto('/');
  await page.getByText(event.title).click();
  await page.getByLabel('Seats').fill('4');
  
  page.on('request', req => {
    if(req.method() === 'POST' && req.url().includes(`/events/${event.id}/bookings`)) apiReq.push(req.url());
  })
  const eventUrl = page.url();
  await page.getByRole('button', {name: 'Book'}).click();
  await expect(page).toHaveURL(eventUrl);

  await expect(page.getByText('You can book at most 3 seats.')).toBeVisible();
  expect(apiReq).toEqual([]);
});

test('D4: booking the same event twice is refused', async ({ page, createEvent }) => {
  // Book 1 seat, go back to the event page, book again.
  // Expect the alert "You already booked this event" (the week 10 rule, from the API).
  const event = await createEvent();

  await page.goto('/');
  await page.getByText(event.title).click();
  await page.getByLabel('Seats').fill('2');
  await page.getByRole('button', {name: 'book'}).click();
  await expect(page).toHaveURL('/my-bookings');

  await page.goto(`/events/${event.id}`);
  await page.getByLabel('Seats').fill('2');
  await page.getByRole('button', {name: 'book'}).click();

  await expect(page.getByRole('alert')).toContainText('You already booked this event');
});
