import { test, expect } from '@playwright/test';
import { STATE } from '../test-env';

test('D5: an organiser creates an event and a student books it', async ({ browser }) => {
  // Two users in one test: one browser context each.
  //   const organiserContext = await browser.newContext({ storageState: STATE.organiser });
  //   const organiser = await organiserContext.newPage();
  // 1. The organiser creates an event with 2 seats using the form (a date in the future!).
  // 2. The student finds it on the home page and books both seats.
  // 3. The organiser reloads the event page: "This event is full."
  // Close both contexts at the end.
  const organiserContext = await browser.newContext({storageState: STATE.organiser});
  const studentContext = await browser.newContext({storageState: STATE.student});

  const organiser = await organiserContext.newPage();
  await organiser.goto('/');
  await organiser.getByRole('link', {name: 'New event'}).click();

  const eventTitle: string = 'Hopes and Dreams on' + Date.now();
  await organiser.getByLabel('Title').fill(eventTitle);
  await organiser.getByLabel('Category').selectOption('Talk');
  await organiser.getByLabel('Starts at').fill((new Date().getFullYear() + 1) + '-03-15T18:00');
  await organiser.getByLabel('Location').fill('Heaven');
  await organiser.getByLabel('capacity').fill('2');
  await organiser.getByLabel('Description').fill('when youre down, hopes and dreams keep you going lmao amirite?');
  await organiser.getByRole('button', {name:'Create event'}).click();
  await expect(organiser).toHaveURL(/\/events\/\d+/);
  const eventUrl = organiser.url();

  const student = await studentContext.newPage();
  await student.goto('/');
  await student.getByRole('link', {name: eventTitle}).click();
  await student.getByLabel('seats').fill('2');
  await student.getByRole('button', {name: 'book'}).click();

  await organiser.reload();
  await expect(organiser).toHaveURL(eventUrl);
  await expect(organiser.getByText('This event is full.')).toBeVisible();

  await organiserContext.close();
  await studentContext.close();
});
