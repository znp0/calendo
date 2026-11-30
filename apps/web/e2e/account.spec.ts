import { expect, test } from '@playwright/test';

import { chooseOption } from './support/select';

import {
  expireSession,
  initialPassword,
  openMainNavigation,
  signIn,
  submitSignIn,
  useSignedInSession,
} from './support/account';
import { exerciseBookingAdministration } from './support/booking-administration';
import {
  createReservation,
  findRoom,
  vietnamDate,
  vietnamTime,
} from './support/bookings';
import { exerciseRoomDiscovery } from './support/room-discovery';

test.use({ colorScheme: 'dark' });

test('a member can sign in, change their password and sign out', async ({
  page,
  isMobile,
}, testInfo) => {
  const email = `member-${testInfo.project.name}-${testInfo.retry}@example.test`;
  const nextPassword = 'disposable changed browser password';

  await page.goto('/account');
  await expect(page).toHaveURL(/\/login$/u);
  await signIn(page, email, initialPassword);
  await expect(page.getByText('Welcome, Nguyễn An.')).toBeVisible();

  await test.step('find rooms using shared filters and inspect room details', () =>
    exerciseRoomDiscovery(page, isMobile));

  if (isMobile) {
    const trigger = page.getByRole('button', { name: 'Open navigation' });
    const menu = page.getByRole('dialog', { name: 'Navigation' });
    await trigger.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
  }
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(
    navigation.getByRole('link', { name: 'Administration' }),
  ).toHaveCount(0);
  await navigation.getByRole('link', { name: 'Account', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Account', exact: true }),
  ).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  await page
    .getByLabel('Current password')
    .fill('disposable incorrect current password');
  await page.getByLabel('New password', { exact: true }).fill(nextPassword);
  await page.getByLabel('Confirm new password').fill(nextPassword);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByText('The current password is incorrect.'),
  ).toBeVisible();

  await page.getByLabel('Current password').fill(initialPassword);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Password changed. Sign in with your new password.',
  );
  await signIn(page, email, nextPassword);

  await page.goto('/admin');
  await expect(
    page.getByRole('heading', { name: 'Administrator access required' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'User accounts' }),
  ).toHaveCount(0);

  await page.goto('/admin/rooms');
  await expect(
    page.getByRole('heading', { name: 'Administrator access required' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create room' })).toHaveCount(
    0,
  );

  await page.goto('/admin/bookings');
  await expect(
    page.getByRole('heading', { name: 'Administrator access required' }),
  ).toBeVisible();
  await expect(
    page.getByRole('search', { name: 'Filter bookings' }),
  ).toHaveCount(0);
  expect((await page.request.get('/api/v1/bookings?scope=ALL')).status()).toBe(
    403,
  );

  const nav = await openMainNavigation(page, isMobile);
  await nav.getByRole('link', { name: 'My bookings' }).click();
  await page.getByRole('tab', { name: 'Past' }).click();
  const past = page.getByRole('article', {
    name: `Họp đã qua ${testInfo.project.name}-${testInfo.retry}`,
  });
  await expect(past).toContainText('Phòng họp Nguyễn Huệ cũ');
  await expect(past.getByRole('button')).toHaveCount(0);

  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
  }
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/u);
  await page.goto('/account');
  await expect(page).toHaveURL(/\/login$/u);
});

test('an admin can manage organization bookings and is redirected when the stored session expires', async ({
  page,
  isMobile,
}, testInfo) => {
  await useSignedInSession(page.request, 'admin@example.test');
  await page.goto('/');

  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
  }
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Administration' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Administration', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'User accounts' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Edit Workspace Admin' }),
  ).toBeVisible();

  await test.step('filter, edit, and cancel a member booking', () =>
    exerciseBookingAdministration(
      page,
      isMobile,
      `${testInfo.project.name}-${testInfo.retry}`,
    ));

  await expireSession(page.request);
  await page.evaluate(() =>
    window.dispatchEvent(new Event('visibilitychange')),
  );
  await expect(page).toHaveURL(/\/login\?notice=expired$/u);
  await expect(page.getByRole('status')).toContainText(
    'Your session expired. Sign in to continue.',
  );
  await expect(page.getByRole('heading', { name: 'All bookings' })).toHaveCount(
    0,
  );
});

test('an admin can create, edit, deactivate, and reactivate a user account', async ({
  browser,
  page,
}, testInfo) => {
  const suffix = `${testInfo.project.name}-${testInfo.retry}`;
  const name = `Nguyễn Minh ${suffix}`;
  const email = `managed-${suffix}@example.test`;
  const updatedName = `Nguyễn Khánh ${suffix}`;
  const updatedEmail = `updated-${suffix}@example.test`;
  const managedPassword = 'disposable managed user password';

  await useSignedInSession(page.request, 'admin@example.test');
  await page.goto('/admin');
  const create = page.getByRole('button', { name: 'Create account' });
  const editor = page.getByRole('dialog');
  const confirmation = page.getByRole('alertdialog');
  const filters = page.getByRole('search', { name: 'Filter user accounts' });
  await expect(
    filters.getByRole('button', { name: 'Clear filters' }),
  ).toBeDisabled();
  const pagination = page.getByRole('navigation', {
    name: 'User account pages',
  });

  await pagination.getByRole('button', { name: 'Next' }).click();
  await expect(pagination).toContainText('Page 2');
  await expect(
    page.getByRole('button', { name: 'Edit Z Pagination 15' }),
  ).toBeVisible();
  await pagination.getByRole('button', { name: 'Previous' }).click();
  await expect(pagination).toContainText('Page 1');
  await page.getByRole('button', { name: 'Edit Workspace Admin' }).click();
  await chooseOption(editor.getByLabel('Role'), 'Member');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor.getByLabel('Role')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(
    editor.getByText(
      'Assign the administrator role to another active account first.',
    ),
  ).toBeVisible();
  await editor.getByRole('button', { name: 'Cancel' }).click();

  const deactivateAdmin = page.getByRole('button', {
    name: 'Deactivate Workspace Admin',
  });
  await deactivateAdmin.click();
  await confirmation
    .getByRole('button', { name: 'Deactivate account' })
    .click();
  await expect(confirmation.getByRole('alert')).toContainText(
    'Assign the administrator role to another active account first.',
  );
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(deactivateAdmin).toBeFocused();

  await create.click();
  await editor.getByRole('button', { name: 'Create account' }).click();
  await expect(editor.getByLabel('Name')).toBeFocused();
  await expect(editor.getByText('Enter a name.')).toBeVisible();
  await editor.getByLabel('Name').fill(name);
  await editor.getByLabel('Work email').fill('admin@example.test');
  await editor.getByLabel('Initial password').fill(managedPassword);
  await editor.getByRole('button', { name: 'Create account' }).click();
  await expect(
    editor.getByText('Enter a different email address.'),
  ).toBeVisible();
  await expect(editor.getByLabel('Name')).toHaveValue(name);
  await expect(editor.getByLabel('Work email')).toBeFocused();
  await editor.getByLabel('Work email').fill(email);
  await editor.getByRole('button', { name: 'Create account' }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByText('Account created.')).toBeVisible();
  await expect(create).toBeFocused();

  await filters.getByLabel('Search by name or email').fill(email);
  await chooseOption(filters.getByLabel('Role', { exact: true }), 'Member');
  await chooseOption(filters.getByLabel('Status', { exact: true }), 'Active');
  await filters.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByText('1 account', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: `Edit ${name}` }).click();
  await expect(editor.getByLabel('Work email')).toHaveValue(email);
  await editor.getByLabel('Name').fill(updatedName);
  await editor.getByLabel('Work email').fill(updatedEmail);
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Account updated.')).toBeVisible();
  await expect(page.getByText('No accounts match your filters.')).toBeVisible();

  await filters.getByLabel('Search by name or email').fill(updatedEmail);
  await filters.getByRole('button', { name: 'Apply filters' }).click();
  await test.step('deactivation revokes a live member session and preserves their booking', async () => {
    const memberContext = await browser.newContext({
      baseURL: new URL(page.url()).origin,
    });
    try {
      const memberPage = await memberContext.newPage();
      await memberPage.goto('/login');
      await signIn(memberPage, updatedEmail, managedPassword);
      await expect(
        memberPage.getByText(`Welcome, ${updatedName}.`),
      ).toBeVisible();
      const room = await findRoom(memberPage.request, 'Z Room 05');
      const day = vietnamDate(
        42 + (testInfo.project.name === 'mobile' ? 3 : 0) + testInfo.retry,
      );
      const booking = await createReservation(memberPage.request, {
        title: `Retained reservation ${suffix}`,
        roomId: room.id,
        startsAt: vietnamTime(day, '10:00'),
        endsAt: vietnamTime(day, '10:30'),
      });
      await memberPage.goto('/bookings');
      await expect(
        memberPage.getByRole('article', { name: booking.title }),
      ).toBeVisible();

      await page
        .getByRole('button', { name: `Deactivate ${updatedName}` })
        .click();
      await expect(confirmation).toContainText(
        'existing bookings will be preserved',
      );
      await confirmation
        .getByRole('button', { name: 'Deactivate account' })
        .click();
      await expect(page.getByText('Account deactivated.')).toBeVisible();

      expect((await memberPage.request.get('/api/v1/bookings')).status()).toBe(
        401,
      );
      await memberPage.evaluate(() =>
        window.dispatchEvent(new Event('visibilitychange')),
      );
      await expect(memberPage).toHaveURL(/\/login\?notice=expired$/u);
      await expect(
        memberPage.getByRole('article', { name: booking.title }),
      ).toHaveCount(0);
      await submitSignIn(memberPage, updatedEmail, managedPassword);
      await expect(
        memberPage.getByRole('main').getByRole('alert'),
      ).toContainText('Invalid email or password.');

      const retained = await page.request.get('/api/v1/bookings', {
        params: { scope: 'ALL', organizerId: booking.organizerId },
      });
      await expect(retained).toBeOK();
      expect(await retained.json()).toMatchObject({ items: [booking] });
    } finally {
      await memberContext.close();
    }
  });
  await expect(page.getByText('No accounts match your filters.')).toBeVisible();

  await chooseOption(filters.getByLabel('Status', { exact: true }), 'Inactive');
  await filters.getByRole('button', { name: 'Apply filters' }).click();
  await page.getByRole('button', { name: `Edit ${updatedName}` }).click();
  await chooseOption(editor.getByLabel('Role'), 'Administrator');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('No accounts match your filters.')).toBeVisible();
  await chooseOption(
    filters.getByLabel('Role', { exact: true }),
    'Administrator',
  );
  await filters.getByRole('button', { name: 'Apply filters' }).click();
  await page.getByRole('button', { name: `Edit ${updatedName}` }).click();
  await expect(editor.getByLabel('Role')).toHaveText('Administrator');
  await chooseOption(editor.getByLabel('Role'), 'Member');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('No accounts match your filters.')).toBeVisible();

  await filters.getByRole('button', { name: 'Clear filters' }).click();
  await expect(
    filters.getByRole('button', { name: 'Clear filters' }),
  ).toBeDisabled();
  await page.getByRole('button', { name: `Activate ${updatedName}` }).click();
  await confirmation.getByRole('button', { name: 'Activate account' }).click();
  await expect(page.getByText('Account activated.')).toBeVisible();
  await expect(
    page.getByRole('button', { name: `Deactivate ${updatedName}` }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
});
