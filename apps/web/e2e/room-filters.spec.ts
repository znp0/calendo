import { expect, test } from '@playwright/test';

import { useSignedInSession } from './support/account';
import { openRoomFilters } from './support/room-filters';

test('top room filters retain drafts and remove applied filters independently', async ({
  page,
  isMobile,
}, testInfo) => {
  await useSignedInSession(
    page.request,
    `member-${testInfo.project.name}-2@example.test`,
  );
  await page.goto('/rooms?location=T%E1%BA%A7ng+5&amenities=Whiteboard&page=2');
  const search = page.getByRole('search', { name: 'Find meeting rooms' });
  let filters = await openRoomFilters(page, isMobile);
  await expect(filters.getByLabel('Floor', { exact: true })).toHaveValue(
    'Tầng 5',
  );
  await expect(
    filters.getByRole('checkbox', { name: 'Whiteboard', exact: true }),
  ).toBeChecked();
  await filters.getByLabel('Minimum capacity').fill('8');
  if (isMobile) {
    await page.keyboard.press('Escape');
    await expect(
      search.getByRole('button', { name: /^Filters/u }),
    ).toBeFocused();
  } else {
    await filters.getByRole('button', { name: /^More filters/u }).click();
  }
  filters = await openRoomFilters(page, isMobile);
  await expect(filters.getByLabel('Minimum capacity')).toHaveValue('8');
  await expect(
    filters.getByRole('checkbox', { name: 'Whiteboard', exact: true }),
  ).toBeChecked();
  await filters
    .getByRole('button', { name: 'Search rooms', exact: true })
    .click();
  await expect(page).toHaveURL(/minCapacity=8/u);
  expect(new URL(page.url()).searchParams.has('page')).toBe(false);
  const applied = page.getByRole('list', { name: 'Applied room filters' });
  await applied
    .getByRole('link', { name: 'Remove filter: Floor: Tầng 5', exact: true })
    .click();
  await expect(
    applied.getByRole('link', {
      name: 'Remove filter: Floor: Tầng 5',
      exact: true,
    }),
  ).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get('minCapacity')).toBe('8');
  expect(new URL(page.url()).searchParams.getAll('amenities')).toEqual([
    'Whiteboard',
  ]);
  await applied
    .getByRole('link', { name: 'Remove filter: Whiteboard', exact: true })
    .click();
  await expect(applied.getByRole('link')).toHaveCount(1);
  expect(new URL(page.url()).searchParams.get('minCapacity')).toBe('8');
  expect(new URL(page.url()).searchParams.has('amenities')).toBe(false);
  await expect(page.getByRole('list', { name: 'Meeting rooms' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('top-room-filters.png') });
  await search
    .getByRole('link', { name: 'Clear filters', exact: true })
    .click();
  await expect(page).toHaveURL(/\/rooms$/u);
  await expect(applied).toHaveCount(0);
});
