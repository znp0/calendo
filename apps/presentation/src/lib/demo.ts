export interface DemoBooking {
  id: number;
  start: number;
  end: number;
  title: string;
  cancelled: boolean;
}

export type DemoResult =
  { ok: true; booking: DemoBooking } | { ok: false; message: string };

export function tryDemoBooking(
  bookings: readonly DemoBooking[],
  start: number,
  end: number,
): DemoResult {
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 9 ||
    end > 12 ||
    start >= end
  ) {
    return {
      ok: false,
      message: 'Chọn giờ bắt đầu trước giờ kết thúc, trong khoảng 09:00–12:00.',
    };
  }
  if (
    bookings.some(
      (booking) =>
        !booking.cancelled && booking.start < end && booking.end > start,
    )
  ) {
    return {
      ok: false,
      message:
        '409 · Phòng đã có lịch vào khung giờ này. Vui lòng chọn giờ khác.',
    };
  }
  return {
    ok: true,
    booking: {
      id: Math.max(0, ...bookings.map(({ id }) => id)) + 1,
      start,
      end,
      title: 'Họp dự án',
      cancelled: false,
    },
  };
}

export function formatHour(hour: number): string {
  return `${String(Math.floor(hour)).padStart(2, '0')}:${hour % 1 === 0 ? '00' : '30'}`;
}

export function calendoUrl(value: string | undefined): string {
  try {
    const url = new URL(value ?? 'http://localhost:3000');
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return 'http://localhost:3000';
    }
    return url.href;
  } catch {
    return 'http://localhost:3000';
  }
}
