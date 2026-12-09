import { expect, test } from '@playwright/test';

import { allSlides } from '../src/content/slides';

test('mở slide trực tiếp, điều hướng bàn phím, lịch sử và phụ lục', async ({
  page,
}) => {
  await page.goto('/#chong-trung');
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'chong-trung',
  );
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'sua-va-huy',
  );
  await page.getByRole('button', { name: 'Mục lục', exact: true }).click();
  await page.getByRole('button', { name: 'Sửa và hủy cùng một lịch' }).click();
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'sua-huy-dong-thoi',
  );
  await page.getByRole('button', { name: 'Về bài chính' }).click();
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'sua-va-huy',
  );
  await page.goBack();
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'sua-huy-dong-thoi',
  );
  await page.goto('/#ket-thuc');
  await expect(page.getByRole('button', { name: 'Slide sau' })).toBeDisabled();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.deck')).toHaveAttribute('data-slide', 'ket-thuc');
});

test('mục lục giữ focus trong hộp thoại và đóng bằng Escape', async ({
  page,
}) => {
  await page.goto('/');
  const opener = page.getByRole('button', { name: 'Mục lục', exact: true });
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.deck')).toHaveAttribute('data-slide', 'mo-dau');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await page.getByRole('button', { name: /Demo đặt và hủy lịch/ }).click();
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'trai-nghiem',
  );
});

test('mô phỏng từ chối trùng, nhận nối tiếp và giải phóng slot sau hủy', async ({
  page,
}) => {
  await page.goto('/#trai-nghiem');
  await page.getByRole('button', { name: 'Xác nhận đặt phòng' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Đã xác nhận 09:00–10:00',
  );
  await page.getByLabel('Bắt đầu').selectOption('9.5');
  await page.getByLabel('Kết thúc').selectOption('10.5');
  await page.getByRole('button', { name: 'Xác nhận đặt phòng' }).click();
  await expect(page.getByRole('status')).toContainText('409');
  await page.getByLabel('Bắt đầu').selectOption('10');
  await page.getByLabel('Kết thúc').selectOption('11');
  await page.getByRole('button', { name: 'Xác nhận đặt phòng' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Đã xác nhận 10:00–11:00',
  );
  await page
    .getByRole('button', { name: 'Hủy lịch', exact: true })
    .first()
    .click();
  await expect(page.getByText('Đã hủy · giữ lịch sử')).toBeVisible();
  await page.getByLabel('Bắt đầu').selectOption('9');
  await page.getByLabel('Kết thúc').selectOption('10');
  await page.getByRole('button', { name: 'Xác nhận đặt phòng' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Đã xác nhận 09:00–10:00',
  );
  await page.getByRole('button', { name: 'Đặt lại mô phỏng' }).click();
  await expect(page.getByText('Cả buổi sáng đang trống')).toBeVisible();
  await page.getByLabel('Bắt đầu').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'trai-nghiem',
  );
});

test('iframe chỉ tải khi chọn, giữ nút tab riêng và mô phỏng khi không kết nối được', async ({
  page,
}) => {
  await page.route('http://localhost:3000/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<html lang="vi"><body><h1>Calendo thử nghiệm</h1><input aria-label="Tiêu đề cuộc họp"></body></html>',
    });
  });
  await page.goto('/#trai-nghiem');
  await expect(page.locator('iframe')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Ứng dụng thật', exact: true })
    .click();
  const frame = page.frameLocator('iframe');
  await expect(
    frame.getByRole('heading', { name: 'Calendo thử nghiệm' }),
  ).toBeVisible();
  await frame.getByLabel('Tiêu đề cuộc họp').fill('Cuộc họp trong iframe');
  await frame.getByLabel('Tiêu đề cuộc họp').press('ArrowRight');
  await expect(page.locator('.deck')).toHaveAttribute(
    'data-slide',
    'trai-nghiem',
  );
  await expect(
    page.getByRole('link', { name: 'Mở tab riêng' }),
  ).toHaveAttribute('target', '_blank');
  await page.getByRole('button', { name: 'Mô phỏng', exact: true }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.unroute('http://localhost:3000/**');
  await page.route('http://localhost:3000/**', (route) => route.abort());
  await page
    .getByRole('button', { name: 'Ứng dụng thật', exact: true })
    .click();
  await expect(page.getByRole('link', { name: 'Mở tab riêng' })).toBeVisible();
  await page.getByRole('button', { name: 'Mô phỏng', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Xác nhận đặt phòng' }),
  ).toBeVisible();
});

test('đọc lời dẫn và tìm câu hỏi tiếng Việt không dấu', async ({ page }) => {
  await page.goto('/study');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Hiểu điều mình',
  );
  await page.getByText('Giới thiệu Calendo', { exact: true }).click();
  await expect(
    page.getByText(/Trong bài này, mình sẽ giới thiệu/),
  ).toBeVisible();
  await page.getByLabel('Tìm chủ đề hoặc câu hỏi').fill('mui gio');
  await expect(
    page.getByRole('heading', {
      name: 'timestamptz có giữ nguyên timezone nhập vào không?',
    }),
  ).toBeVisible();
  await page.getByLabel('Tìm chủ đề hoặc câu hỏi').fill('khong-co-chu-de-nay');
  await expect(page.getByText(/Chưa có câu hỏi phù hợp/)).toBeVisible();
  await page.getByRole('button', { name: 'Xóa tìm kiếm' }).click();
  await expect(page.getByRole('status')).toContainText('24');
});

test('mọi slide vừa chiều ngang, reduced motion và in PDF đủ nội dung', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const slide of allSlides) {
    await page.evaluate((id) => {
      window.location.hash = id;
    }, slide.id);
    await expect(page.locator('.deck')).toHaveAttribute('data-slide', slide.id);
    await expect(page.locator('.slide h1')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      )
      .toBe(true);
    await expect
      .poll(() =>
        page
          .locator('.deck-main')
          .evaluate((element) => element.scrollWidth <= element.clientWidth),
      )
      .toBe(true);
  }
  await page.goto('/#mo-dau');
  await expect(page.locator('.deck')).toHaveClass(/reduced-motion/);
  await page.screenshot({
    path: testInfo.outputPath('cover.png'),
    fullPage: true,
  });
  await page.goto('/#chong-trung');
  await page.screenshot({
    path: testInfo.outputPath('constraint.png'),
    fullPage: true,
  });
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-slide')).toHaveCount(22);
  await expect(page.locator('.deck')).toBeHidden();
  await expect(page.locator('.print-slide').first()).toBeVisible();
  await page.pdf({
    path: testInfo.outputPath('calendo.pdf'),
    printBackground: true,
    preferCSSPageSize: true,
  });
  await page.goto('/study');
  await expect(page.locator('.question-answer').first()).toBeVisible();
  await page.pdf({
    path: testInfo.outputPath('study.pdf'),
    printBackground: true,
    preferCSSPageSize: true,
  });
});

test('chuyển nhanh và đảo chiều không để nội dung bị ẩn', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.deck')).toHaveAttribute('data-slide', 'mo-dau');
  await expect(page.locator('.slide')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.deck')).toHaveAttribute('data-slide', 'bai-toan');
  await expect(page.locator('.slide-heading')).toHaveCSS('opacity', '1');
  await expect(page.locator('.slide-body')).toHaveCSS('opacity', '1');
});

test('minh họa 2D giữ nội dung dùng được khi WebGL không có', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (
        this: HTMLCanvasElement,
        type: string,
        ...args: unknown[]
      ) {
        if (type.includes('webgl')) {
          return null;
        }
        return Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Giới thiệu Calendo',
  );
  await expect(page.locator('.room-fallback')).toBeVisible();
  await page.getByRole('button', { name: 'Slide sau' }).click();
  await expect(page.locator('.deck')).toHaveAttribute('data-slide', 'bai-toan');
});
