import { expect, test } from '@playwright/test';

test('model giữ nguyên khung render khi đi qua slide 4, 5, 6 và quay lại', async ({
  page,
}) => {
  await page.goto('/');
  const stage = page.locator('.scene-stage');
  const canvas = stage.locator('canvas');
  await expect(canvas).toBeAttached();
  await expect
    .poll(() =>
      canvas.evaluate(
        (element) =>
          element instanceof HTMLCanvasElement &&
          element.width >= element.clientWidth - 1 &&
          element.height >= element.clientHeight - 1,
      ),
    )
    .toBe(true);
  await page.evaluate(() => {
    window.location.hash = 'pham-vi';
  });
  await expect(page.locator('.deck')).toHaveAttribute('data-slide', 'pham-vi');
  await expect(stage).toHaveCSS('opacity', '0');
  await canvas.evaluate((element) => {
    element.dataset.transitionIdentity = 'persistent';
  });
  const initial = await stage.boundingBox();
  expect(initial).not.toBeNull();

  for (const id of ['hanh-trinh', 'trai-nghiem', 'hanh-trinh', 'pham-vi']) {
    const frames = await page.evaluate(async (slideId) => {
      const element = document.querySelector('.scene-stage');
      const surface = element?.querySelector('canvas');
      if (!element || !surface) {
        throw new Error('Scene has not mounted');
      }
      const samples: {
        x: number;
        y: number;
        width: number;
        height: number;
        canvasWidth: number;
        canvasHeight: number;
      }[] = [];
      window.location.hash = slideId;
      const start = performance.now();
      while (performance.now() - start < 1_200) {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        const rect = element.getBoundingClientRect();
        samples.push({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          canvasWidth: surface.width,
          canvasHeight: surface.height,
        });
      }
      return samples;
    }, id);
    await expect(page.locator('.deck')).toHaveAttribute('data-slide', id);
    await expect(canvas).toHaveAttribute(
      'data-transition-identity',
      'persistent',
    );
    expect(frames.length).toBeGreaterThan(1);
    expect(new Set(frames.map((frame) => frame.canvasWidth)).size).toBe(1);
    expect(new Set(frames.map((frame) => frame.canvasHeight)).size).toBe(1);
    for (const frame of frames) {
      for (const dimension of ['x', 'y', 'width', 'height'] as const) {
        expect(
          Math.abs(frame[dimension] - initial![dimension]),
          `${id}: scene ${dimension} changed during the transition`,
        ).toBeLessThan(1);
      }
    }
    if (id === 'hanh-trinh') {
      await page.screenshot({ path: test.info().outputPath('journey.png') });
    }
  }
});
