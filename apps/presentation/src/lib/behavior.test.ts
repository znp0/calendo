import { describe, expect, it } from 'vitest';

import { appendixSlides, defaultSlide, mainSlides } from '@/content/slides';
import { calendoUrl, tryDemoBooking } from '@/lib/demo';
import { adjacentSlide, resolveHash } from '@/lib/navigation';

describe('điều hướng trình chiếu', () => {
  it('mở trực tiếp slide từ hash và phục hồi hash không hợp lệ', () => {
    expect(resolveHash('#chong-trung')).toBe('chong-trung');
    expect(resolveHash('#khong-co')).toBe(defaultSlide.id);
    expect(resolveHash('#%E0%A4%A')).toBe(defaultSlide.id);
  });

  it('dừng bài chính tại kết luận thay vì tự chuyển qua phụ lục', () => {
    expect(adjacentSlide(mainSlides.at(-1)!.id, 1)).toBe('ket-thuc');
    expect(adjacentSlide(defaultSlide.id, -1)).toBe(defaultSlide.id);
  });

  it('cho điều hướng trong phụ lục với biên riêng', () => {
    expect(adjacentSlide(appendixSlides[0]!.id, -1)).toBe(
      appendixSlides[0]!.id,
    );
    expect(adjacentSlide(appendixSlides[0]!.id, 1)).toBe(appendixSlides[1]!.id);
    expect(adjacentSlide(appendixSlides.at(-1)!.id, 1)).toBe(
      appendixSlides.at(-1)!.id,
    );
  });
});

describe('mô phỏng đặt phòng', () => {
  it('từ chối lịch chồng giờ nhưng chấp nhận lịch nối tiếp', () => {
    const first = tryDemoBooking([], 9, 10);
    expect(first.ok).toBe(true);
    if (!first.ok) {
      throw new Error('Expected a confirmed booking');
    }
    expect(tryDemoBooking([first.booking], 9.5, 10.5).ok).toBe(false);
    expect(tryDemoBooking([first.booking], 10, 11).ok).toBe(true);
    expect(tryDemoBooking([first.booking], 9, 10).ok).toBe(false);
  });

  it('giải phóng slot khi hủy và giữ ID lịch sử khác nhau', () => {
    const cancelled = {
      id: 3,
      start: 9,
      end: 10,
      title: 'Lịch cũ',
      cancelled: true,
    };
    const result = tryDemoBooking([cancelled], 9, 10);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error('Expected released slot');
    }
    expect(result.booking.id).toBe(4);
    expect(cancelled.cancelled).toBe(true);
  });

  it.each([
    [10, 9],
    [10, 10],
    [8, 9],
    [11, 13],
    [Number.NaN, 10],
  ])('từ chối khoảng không hợp lệ %s–%s', (start, end) => {
    expect(tryDemoBooking([], start, end).ok).toBe(false);
  });
});

describe('địa chỉ ứng dụng thật', () => {
  it('giữ địa chỉ http/https và từ chối scheme hay credential không phù hợp', () => {
    expect(calendoUrl('https://calendo.example.test/rooms')).toBe(
      'https://calendo.example.test/rooms',
    );
    expect(calendoUrl('javascript:alert(1)')).toBe('http://localhost:3000');
    expect(calendoUrl('https://name:password@example.test')).toBe(
      'http://localhost:3000',
    );
    expect(calendoUrl('not a url')).toBe('http://localhost:3000');
  });
});
