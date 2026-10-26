const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const FRONTEND = process.env.FRONTEND_URL || 'http://localhost:3000';
const BACKEND = process.env.BACKEND_URL || 'http://localhost:5000';

const ARTIFACTS = process.env.ARTIFACTS_DIR || '/logs/artifacts';
try {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
} catch (e) {
  void e;
}

function writeJson(name, data) {
  try {
    fs.writeFileSync(path.join(ARTIFACTS, name), JSON.stringify(data, null, 2));
  } catch (e) {
    void e;
  }
}

function uniqueId(tag) {
  return `qa.${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}`;
}

async function createClass(request, name, capacity, price) {
  const resp = await request.post(`${BACKEND}/api/classes`, { data: { name, capacity, price } });
  expect(resp.ok(), `creating class "${name}" should succeed`).toBeTruthy();
  return resp.json();
}

test('[P2P] can create a new class and render it', async ({ page }) => {
  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const uId = uniqueId('class');
  await page.fill('input[placeholder="Class Name"]', uId);
  await page.fill('input[placeholder="Capacity"]', '10');
  await page.fill('input[placeholder="Price ($)"]', '15');
  await page.click('[data-testid="create-btn"]');
  await expect(page.locator('.container')).toContainText(uId);
});

test('[F2P][D1] classes allow booking up to exactly their full capacity', async ({ request }) => {
  const cls = await createClass(request, uniqueId('d1-boundary'), 2, 10);

  const firstResp = await request.post(`${BACKEND}/api/classes/${cls.id}/book`, { data: { member: 'Member 1' } });
  expect(firstResp.ok(), 'the first booking should succeed').toBeTruthy();

  const finalResp = await request.post(`${BACKEND}/api/classes/${cls.id}/book`, { data: { member: 'Member 2' } });
  writeJson('d1_final_status.json', { status: finalResp.status() });

  expect(finalResp.ok(), 'a booking that fills the very last available spot must be permitted').toBeTruthy();
});

test('[F2P][D2] booking a class priced at $19.99 does not drop a penny on the revenue calculation', async ({
  request,
  page
}) => {
  const cls = await createClass(request, uniqueId('d2-float'), 10, 19.99);
  await request.post(`${BACKEND}/api/classes/${cls.id}/book`, { data: { member: 'Test Member' } });

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const revText = await page.getByTestId(`rev-${cls.id}`).innerText();
  writeJson('d2_revenue_text.json', { revText });

  expect(revText, 'a single $19.99 booking must show revenue of exactly $19.99, not $19.98').toContain('19.99');
});

test('[F2P][D3] canceling a booking instantly updates the spots available UI counter', async ({ request, page }) => {
  const cls = await createClass(request, uniqueId('d3-stale'), 5, 10);
  const bookResp = await request.post(`${BACKEND}/api/classes/${cls.id}/book`, { data: { member: 'Stale Tester' } });
  const booked = await bookResp.json();
  const bookingId = booked.bookings[0].id;

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const spotsLabel = page.getByTestId(`spots-${cls.id}`);
  await expect(spotsLabel).toHaveText(`Spots Available: 4 / 5`);

  await page.getByTestId(`cancel-${bookingId}`).click();

  await expect(
    spotsLabel,
    'the spots-available counter must update immediately after a cancellation, without a page reload'
  ).toHaveText(`Spots Available: 5 / 5`, { timeout: 8000 });
});

test('[F2P][D4] deleting a class successfully removes it from the schedule', async ({ request, page }) => {
  const cls = await createClass(request, uniqueId('d4-delete'), 10, 10);

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const deleteButton = page.getByTestId(`del-class-${cls.id}`);
  await deleteButton.waitFor({ state: 'attached', timeout: 10000 });
  await deleteButton.click();

  await expect(page.getByTestId(`class-${cls.id}`)).toHaveCount(0, { timeout: 8000 });

  const listRes = await request.get(`${BACKEND}/api/classes`);
  const list = await listRes.json();
  const found = list.find((c) => c.id === cls.id);
  writeJson('d4_class_after.json', found);

  expect(found, 'the delete route must correctly coerce the ID and actually remove the class').toBeUndefined();
});

test('[F2P][D5] rapid double-clicking Book Class only creates one booking', async ({ page, request }) => {
  const uId = uniqueId('d5-race');
  await createClass(request, uId, 10, 20);

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });

  const card = page.locator('.class-card', { hasText: uId });
  await card.locator('input[placeholder="Member Name"]').fill('Speed Booker');

  const bookButton = card.locator('button:has-text("Book Class")');
  await bookButton.waitFor({ state: 'attached', timeout: 10000 });

  // Dispatch two clicks back-to-back inside the page's own JS turn, before
  // either handler has had a chance to await anything -- two separate
  // locator.click() calls can get serialized by Playwright's own
  // actionability waiting and land after the first booking already
  // completed, which would pass vacuously either way.
  await bookButton.evaluate((el) => {
    el.click();
    el.click();
  });

  await page.waitForTimeout(1000);
  const res = await request.get(`${BACKEND}/api/classes`);
  const classes = await res.json();
  const targetCls = classes.find((c) => c.name === uId);
  writeJson('d5_bookings.json', targetCls.bookings);

  expect(targetCls.bookings.length, 'a rapid double-click on Book Class must not create the same booking twice').toBe(
    1
  );
});

test('[F2P][D6] long attendee lists wrap instead of being horizontally clipped', async ({ request, page }) => {
  const cls = await createClass(request, uniqueId('d6-layout'), 20, 5);
  for (let i = 0; i < 15; i++) {
    // eslint-disable-next-line no-await-in-loop
    await request.post(`${BACKEND}/api/classes/${cls.id}/book`, { data: { member: `Long Member Name ${i}` } });
  }

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const listContainer = page.getByTestId(`attendees-${cls.id}`);
  await listContainer.waitFor({ state: 'attached' });

  const isClipped = await listContainer.evaluate((el) => el.scrollWidth > el.clientWidth);
  writeJson('d6_clipped.json', { isClipped });

  expect(isClipped, 'the attendee list must wrap onto new lines, not clip horizontally off the card edge').toBe(
    false
  );
});

test('[F2P][D7] canceled bookings do not inflate the total class revenue', async ({ request, page }) => {
  const cls = await createClass(request, uniqueId('d7-integrity'), 10, 100);
  const bookResp = await request.post(`${BACKEND}/api/classes/${cls.id}/book`, { data: { member: 'Canceler' } });
  const booked = await bookResp.json();
  const bookingId = booked.bookings[0].id;

  await request.delete(`${BACKEND}/api/classes/${cls.id}/bookings/${bookingId}`);

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const revText = await page.getByTestId(`rev-${cls.id}`).innerText();
  writeJson('d7_revenue_text.json', { revText });

  // A loose substring check for "0.00" would also match "100.00" (the
  // broken value, which still includes the canceled booking's $100 fee)
  // since it ends in that exact substring -- assert the exact displayed
  // text instead of merely containing it.
  expect(revText, 'a canceled booking must be fully excluded from the revenue total').toBe('Revenue: $0.00');
});

test('[P2P] a class with unrelated bookings keeps an independent revenue and spots count', async ({ request }) => {
  const classA = await createClass(request, uniqueId('p2p-a'), 5, 20);
  const classB = await createClass(request, uniqueId('p2p-b'), 5, 30);

  await request.post(`${BACKEND}/api/classes/${classA.id}/book`, { data: { member: 'Only In A' } });

  const listRes = await request.get(`${BACKEND}/api/classes`);
  const list = await listRes.json();
  const foundB = list.find((c) => c.id === classB.id);

  expect(foundB.revenue, 'a class with no bookings of its own should show zero revenue').toBe(0);
  expect(foundB.spotsAvailable, 'a class with no bookings should show its full capacity as available').toBe(5);
});
