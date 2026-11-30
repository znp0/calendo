import { expect, test } from '@playwright/test';

import { useSignedInSession } from './support/account';

test('admin filter bars align controls and use consistent action states', async ({
  page,
  isMobile,
}, testInfo) => {
  await useSignedInSession(page.request, 'admin@example.test');
  const sections = [
    { path: '/admin', label: 'Filter user accounts' },
    { path: '/admin/rooms', label: 'Filter rooms' },
    { path: '/admin/bookings', label: 'Filter bookings' },
  ];
  let previousColumn: { x: number; width: number } | undefined;
  for (const section of sections) {
    await page.goto(section.path);
    const form = page.getByRole('search', { name: section.label });
    const apply = form.getByRole('button', {
      name: 'Apply filters',
      exact: true,
    });
    const clear = form.getByRole('button', {
      name: 'Clear filters',
      exact: true,
    });
    await expect(clear).toBeDisabled();
    await expect(apply).toHaveCSS('background-color', 'rgb(224, 11, 65)');
    const actionBoxes = await form
      .getByRole('button', { name: /^(Apply filters|Clear filters)$/u })
      .evaluateAll((buttons) =>
        buttons.map((button) => {
          const box = button.getBoundingClientRect();
          return { height: box.height, y: box.y };
        }),
      );
    expect(actionBoxes).toHaveLength(2);
    expect(actionBoxes[0]).toEqual(actionBoxes[1]);
    const controls = form.locator(
      '[data-slot=input], [data-slot=select-trigger]',
    );
    if (!isMobile) {
      const boxes = await controls.evaluateAll((items) =>
        items.map((item) => {
          const box = item.getBoundingClientRect();
          return { y: box.y, x: box.x, height: box.height, width: box.width };
        }),
      );
      expect(
        Math.max(...boxes.map((box) => box.y)) -
          Math.min(...boxes.map((box) => box.y)),
      ).toBeLessThan(1);
      const last = boxes.at(-1);
      expect(last).toBeDefined();
      if (previousColumn && last) {
        expect(Math.abs(previousColumn.x - last.x)).toBeLessThan(1);
        expect(Math.abs(previousColumn.width - last.width)).toBeLessThan(1);
      }
      previousColumn = last;
    }
    await page.screenshot({
      path: testInfo.outputPath(`${section.label.replaceAll(' ', '-')}.png`),
      fullPage: true,
    });
  }
});

test('admin navigation and booking tabs share active, hover, and keyboard-focus styles', async ({
  page,
}, testInfo) => {
  await useSignedInSession(page.request, 'admin@example.test');
  const states = [];
  for (const section of [
    {
      path: '/admin',
      group: 'Administration sections',
      role: 'link' as const,
      active: 'Users',
      inactive: 'Room management',
    },
    {
      path: '/bookings',
      group: 'Booking history',
      role: 'tab' as const,
      active: 'Upcoming',
      inactive: 'Past',
    },
  ]) {
    await page.goto(section.path);
    const group = page.getByRole(
      section.role === 'link' ? 'navigation' : 'tablist',
      { name: section.group },
    );
    const active = group.getByRole(section.role, {
      name: section.active,
      exact: true,
    });
    const inactive = group.getByRole(section.role, {
      name: section.inactive,
      exact: true,
    });
    const readStyles = (locator: typeof active) =>
      locator.evaluate(async (element) => {
        await Promise.all(
          element
            .getAnimations()
            .map((animation) => animation.finished.catch(() => undefined)),
        );
        const style = getComputedStyle(element);
        const indicator = getComputedStyle(element, '::after');
        return {
          color: style.color,
          background: style.backgroundColor,
          weight: style.fontWeight,
          height: style.height,
          padding: style.padding,
          radius: style.borderRadius,
          focusRing: style.boxShadow,
          outline: style.outlineStyle,
          indicator: indicator.opacity,
          indicatorColor: indicator.backgroundColor,
        };
      });
    const selected = await readStyles(active);
    const idle = await readStyles(inactive);
    await inactive.hover();
    const hovered = await readStyles(inactive);
    await page.mouse.move(0, 0);
    await page.keyboard.press('Tab');
    await inactive.focus();
    const focused = await readStyles(inactive);
    states.push({ selected, idle, hovered, focused });
    await page.screenshot({
      path: testInfo.outputPath(`${section.role}-tabs.png`),
      fullPage: true,
    });
  }
  expect(states[0]).toEqual(states[1]);
});
