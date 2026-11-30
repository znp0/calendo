import type { Locator } from '@playwright/test';

export async function chooseOption(trigger: Locator, label: string | RegExp) {
  await trigger.click();
  await trigger
    .page()
    .getByRole('option', { name: label, exact: typeof label === 'string' })
    .click();
}
