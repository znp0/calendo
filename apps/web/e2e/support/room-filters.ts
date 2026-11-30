import type { Page } from '@playwright/test';

export async function openRoomFilters(page: Page, isMobile: boolean) {
  const search = page.getByRole('search', { name: 'Find meeting rooms' });
  if (isMobile) {
    await search
      .getByRole('button', { name: /^Filters(?: \(\d+\))?$/u })
      .click();
    return page.getByRole('dialog', { name: 'Room filters', exact: true });
  }
  const more = search.getByRole('button', {
    name: /^More filters(?: \(\d+\))?$/u,
  });
  if ((await more.getAttribute('aria-expanded')) !== 'true') {
    await more.click();
  }
  return search;
}
