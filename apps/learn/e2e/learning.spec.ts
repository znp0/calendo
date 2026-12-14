import { expect, test, type Page } from '@playwright/test';

function collectBrowserErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      ['warning', 'error'].includes(message.type()) &&
      message.text().includes('Base UI:')
    ) {
      errors.push(message.text());
    }
  });
  return errors;
}

test('course home, topology inspection, and mobile navigation are usable', async ({
  page,
}, testInfo) => {
  const errors = collectBrowserErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'behind the command',
  );
  await page.getByRole('button', { name: /PostgreSQL Private/ }).click();
  await expect(page.locator('.node-inspector')).toContainText(
    'non-overlapping bookings',
  );
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Open course menu' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Open course menu' }),
    ).toBeFocused();
  }
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('learning-home.png'),
    fullPage: true,
  });
  await page.getByRole('link', { name: 'Start learning', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Linux foundations',
  );
  expect(errors).toEqual([]);
});

test('notes and completion survive reload, export, and require confirmation to reset', async ({
  page,
}) => {
  await page.goto('/lessons/linux?view=exercises&exercise=1.1');
  await page.getByRole('button', { name: 'Write your observations' }).click();
  await page
    .getByLabel('Your prediction')
    .fill('The server will listen on loopback.');
  await page.getByLabel('What you observed').fill('HTTP 200 and one listener.');
  await page.getByRole('button', { name: 'Mark as understood' }).click();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Completed — undo' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Write your observations' }).click();
  await expect(page.getByLabel('Your prediction')).toHaveValue(
    'The server will listen on loopback.',
  );
  await page.goto('/notebook');
  await expect(
    page.getByText('The server will listen on loopback.'),
  ).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export notebook' }).click();
  expect((await download).suggestedFilename()).toMatch(
    /calendo-learning-notebook.*\.json/,
  );
  await page.getByRole('button', { name: 'Reset learning data' }).click();
  await page.getByRole('button', { name: 'Keep my notes' }).click();
  await expect(
    page.getByText('The server will listen on loopback.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Reset learning data' }).click();
  await page.getByRole('button', { name: 'Reset notes and progress' }).click();
  await expect(
    page.getByText('Your first observation belongs here.'),
  ).toBeVisible();
});

test('knowledge checks explain wrong and correct answers', async ({ page }) => {
  await page.goto('/lessons/docker');
  await page.getByRole('tab', { name: 'Check your thinking' }).click();
  await expect(
    page.getByRole('button', { name: 'Check answer' }),
  ).toBeDisabled();
  await page.getByLabel('In the removed container’s writable layer.').check();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('status')).toContainText('Take another look');
  await page
    .getByLabel('In the named volume, which has a separate lifecycle.')
    .check();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('status')).toContainText('That’s right');
});

test('network, release, and recovery simulations respond to changes', async ({
  page,
}) => {
  await page.goto('/playground');
  await page.getByRole('button', { name: 'API stops', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'HTTP 502' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Database stops', exact: true })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'HTTP 503' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Reset simulation' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'HTTP 200' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Deploy v2', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Publish v2', exact: true }).click();
  await page.getByRole('button', { name: 'Deploy v2', exact: true }).click();
  await expect(page.getByText('Serving v2', { exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: 'Roll back to v1', exact: true })
    .click();
  await expect(page.getByText('Serving v1', { exact: true })).toBeVisible();
  await page.getByLabel(/Time between successful backups/).focus();
  await page.keyboard.press('End');
  await expect(
    page.getByText('Exceeds the 24-hour practice RPO'),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
});

test('search leads to the right exercise and missing searches have a useful empty state', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('searchbox', { name: 'Search lessons and exercises' })
    .fill('port conflict');
  await page
    .getByRole('searchbox', { name: 'Search lessons and exercises' })
    .press('Enter');
  await page
    .getByRole('link', { name: /Exercise 1.3 — Resolve a port conflict/ })
    .click();
  await expect(
    page.getByRole('tab', { name: 'Try it yourself' }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('button', { name: /Exercise 1.3 Resolve a port conflict/ }),
  ).toHaveAttribute('aria-expanded', 'true');
  await page.goto('/search?q=no-such-concept-7391');
  await expect(page.getByText('No matching sections yet.')).toBeVisible();
});

test('commands copy exactly, hints reveal, and wide code stays within the page', async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/lessons/linux?view=exercises');
  const code = page.locator('.code-block').first();
  const expected = await code.locator('pre code').innerText();
  await code.getByRole('button', { name: 'Copy code' }).click();
  await expect(code.getByRole('status')).toContainText('Copied to clipboard');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    expected,
  );
  await page.getByRole('button', { name: 'Show hints & explanation' }).click();
  await expect(page.locator('.hint-panel')).toContainText('ps');
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('learning-exercise.png'),
    fullPage: true,
  });
});

test('unavailable browser storage retains session progress with clear feedback', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Disabled', 'SecurityError');
    };
  });
  await page.goto('/lessons/linux?view=exercises');
  await page.getByRole('button', { name: 'Mark as understood' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Browser storage is unavailable',
  );
  await expect(
    page.getByRole('button', { name: 'Completed — undo' }),
  ).toBeVisible();
});

test('all lessons and resources render without overflow or runtime errors', async ({
  page,
}, testInfo) => {
  const errors = collectBrowserErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of [
    '/lessons/linux',
    '/lessons/docker',
    '/lessons/networking',
    '/lessons/compose',
    '/lessons/ci',
    '/lessons/delivery',
    '/lessons/recovery',
    '/lessons/operations',
    '/resources/setup',
    '/resources/workbook',
    '/resources/solutions',
    '/resources/capstone',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
  }
  await page.goto('/does-not-exist');
  await expect(
    page.getByText('That page is off the learning path.'),
  ).toBeVisible();
  expect(errors).toEqual([]);
  await page.goto('/playground');
  await page.screenshot({
    path: testInfo.outputPath('learning-playground.png'),
    fullPage: true,
  });
});

test('corrupt saved data can be reset without crashing the notebook', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('calendo-learn:v1', '{broken'),
  );
  await page.goto('/notebook');
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Saved data could not be read',
  );
  await page.getByRole('button', { name: 'Reset learning data' }).click();
  await page.getByRole('button', { name: 'Reset notes and progress' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  await expect(
    page.getByText('Your first observation belongs here.'),
  ).toBeVisible();
});

test('clipboard rejection explains how to copy the code manually', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: () => Promise.reject(new Error('Clipboard disabled')),
      },
      configurable: true,
    });
  });
  await page.goto('/lessons/linux?view=exercises');
  const code = page.locator('.code-block').first();
  await code.getByRole('button', { name: 'Copy code' }).click();
  await expect(code.getByRole('status')).toContainText(
    'Select and copy the code below',
  );
});

test('navigation keeps native link semantics without Base UI warnings', async ({
  page,
}) => {
  const errors = collectBrowserErrors(page);
  await page.goto('/');
  const start = page.getByRole('link', { name: 'Start learning', exact: true });
  await expect(start).toHaveAttribute('href', '/lessons/linux');
  await expect(start).not.toHaveAttribute('role', 'button');
  await expect(
    page.getByRole('link', { name: 'Open module', exact: true }),
  ).toHaveAttribute('href', '/lessons/linux');
  await start.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Linux foundations',
  );
  await page
    .getByRole('link', { name: 'Open your notebook', exact: true })
    .click();
  await page.getByRole('link', { name: 'Try the first exercise' }).click();
  await expect(
    page.getByRole('tab', { name: 'Try it yourself' }),
  ).toHaveAttribute('aria-selected', 'true');
  await page.goto('/lessons/operations');
  await page.getByRole('link', { name: 'Open the final rehearsal' }).click();
  await expect(page).toHaveURL(/\/resources\/capstone$/);
  await page.goto('/search?q=no-such-concept-7391');
  await page.getByRole('link', { name: 'Browse modules' }).click();
  await expect(page).toHaveURL(/\/#learning-path$/);
  await page.goto('/does-not-exist');
  await page.getByRole('link', { name: 'Back to the course' }).click();
  await expect(start).toBeVisible();
  expect(errors).toEqual([]);
});
