import { expect, test } from '@playwright/test';

test('bài chiếu có header/footer gọn và không lộ công cụ chuẩn bị', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.slide')).toBeFocused();
  await expect(page.locator('.deck-header').getByRole('button')).toHaveCount(2);
  await expect(page.locator('.deck-footer').getByRole('button')).toHaveCount(2);
  await expect(page.getByRole('link', { name: /Ôn tập/ })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: /In bài|Ghi chú|chuyển động/ }),
  ).toHaveCount(0);
  await expect
    .poll(() =>
      page
        .locator('.deck-header')
        .evaluate((element) => element.getBoundingClientRect().height),
    )
    .toBeLessThanOrEqual(48);
  await expect
    .poll(() =>
      page
        .locator('.deck-footer')
        .evaluate((element) => element.getBoundingClientRect().height),
    )
    .toBeLessThanOrEqual(44);
  await page.keyboard.press('m');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByRole('dialog').getByRole('link', { name: /Ôn tập/ }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole('dialog')
      .getByRole('button', { name: /In bài|Ghi chú|chuyển động/ }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.screenshot({
    path: test.info().outputPath('compact-audience.png'),
    fullPage: true,
  });
});

test('script ở cửa sổ riêng, đồng bộ hai chiều và giữ đúng bài chiếu', async ({
  page,
  context,
}) => {
  await page.goto('/#chong-trung');
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'chong-trung',
  );
  const popupPromise = page.waitForEvent('popup');
  await page.keyboard.press('p');
  const presenter = await popupPromise;
  await expect(presenter.getByRole('status')).toHaveText(
    'Đã kết nối với bài chiếu',
  );
  await expect(presenter.getByRole('heading', { level: 1 })).toContainText(
    'Ràng buộc chống trùng lịch',
  );
  await expect(presenter.locator('.presenter-note')).toContainText(
    'GiST exclusion constraint',
  );
  await expect(page.getByText('Lời dẫn', { exact: true })).toHaveCount(0);

  await presenter
    .getByRole('button', { name: 'Slide sau', exact: true })
    .click();
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'sua-va-huy',
  );
  await expect(presenter.getByRole('heading', { level: 1 })).toHaveText(
    'Cập nhật và hủy lịch',
  );
  await page.bringToFront();
  await page.keyboard.press('ArrowRight');
  await expect(presenter.getByRole('heading', { level: 1 })).toHaveText(
    'Phiên đăng nhập và múi giờ',
  );

  const unrelated = await context.newPage();
  await unrelated.goto('/#bai-toan');
  await expect(unrelated.locator('.deck')).toHaveAttribute(
    'data-slide',
    'bai-toan',
  );
  await presenter.getByLabel('Chuyển đến slide').selectOption('mui-gio');
  await expect(page.locator('.deck')).toHaveAttribute('data-slide', 'mui-gio');
  await expect(unrelated.locator('.deck')).toHaveAttribute(
    'data-slide',
    'bai-toan',
  );
  await expect(presenter.getByRole('heading', { level: 1 })).toHaveText(
    'Lưu và hiển thị thời gian',
  );
  await expect(
    page.getByRole('button', { name: 'Về bài chính' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Về bài chính' }).click();
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'bao-mat-thoi-gian',
  );

  await presenter.screenshot({
    path: test.info().outputPath('presenter-console.png'),
    fullPage: true,
  });
  await presenter.getByRole('link', { name: 'Ôn tập slide này' }).click();
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'bao-mat-thoi-gian',
  );
  await expect(page).not.toHaveURL(/study/);
  await unrelated.close();
  await page.close();
  await expect(presenter.getByRole('status')).toHaveText(
    'Chưa kết nối với bài chiếu',
  );
});

test('có thể mở cửa sổ người trình bày trước và khởi động bài chiếu', async ({
  page,
}) => {
  await page.goto('/presenter');
  await expect(page.getByRole('status')).toHaveText(
    'Chưa kết nối với bài chiếu',
  );
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Mở bài chiếu' }).click();
  const stage = await popupPromise;
  await expect(page.getByRole('status')).toHaveText('Đã kết nối với bài chiếu');
  await expect(stage.locator('.deck')).toHaveAttribute('data-slide', 'mo-dau');
  await page.getByRole('button', { name: 'Slide sau', exact: true }).click();
  await expect(stage.locator('.deck')).toHaveAttribute(
    'data-slide',
    'bai-toan',
  );
});
