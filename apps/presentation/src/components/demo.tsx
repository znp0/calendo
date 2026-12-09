'use client';

import { useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';

import { Icon } from '@/components/icon';
import { calendoUrl, formatHour, tryDemoBooking } from '@/lib/demo';
import type { DemoBooking } from '@/lib/demo';

const hours = [9, 9.5, 10, 10.5, 11, 11.5, 12];
const realUrl = calendoUrl(process.env.NEXT_PUBLIC_CALENDO_URL);

export function Demo() {
  const [mode, setMode] = useState<'simulation' | 'live'>('simulation');
  const [bookings, setBookings] = useState<DemoBooking[]>([]);
  const [start, setStart] = useState(9);
  const [end, setEnd] = useState(10);
  const [notice, setNotice] = useState({
    ok: true,
    message: 'Chọn một khung giờ để bắt đầu.',
  });
  const [loaded, setLoaded] = useState(false);

  const book = (event: FormEvent) => {
    event.preventDefault();
    const result = tryDemoBooking(bookings, start, end);
    if (!result.ok) {
      setNotice({ ok: false, message: result.message });
      return;
    }
    setBookings((current) => [...current, result.booking]);
    setNotice({
      ok: true,
      message: `Đã xác nhận ${formatHour(start)}–${formatHour(end)}. Thử chọn giờ trùng với lịch này để xem cách xử lý.`,
    });
  };

  return (
    <div className="demo-shell">
      <div className="demo-toolbar">
        <div className="segmented" role="group" aria-label="Chế độ minh họa">
          <button
            aria-pressed={mode === 'simulation'}
            onClick={() => setMode('simulation')}
          >
            Mô phỏng
          </button>
          <button
            aria-pressed={mode === 'live'}
            onClick={() => {
              setMode('live');
              setLoaded(false);
            }}
          >
            Ứng dụng thật
          </button>
        </div>
        <a
          href={realUrl}
          target="_blank"
          rel="noreferrer"
          className="text-button"
        >
          Mở tab riêng <Icon name="external" />
        </a>
      </div>
      {mode === 'live' ? (
        <div className="live-demo">
          <p className="demo-caption">
            Đang dùng Calendo tại {new URL(realUrl).host}. Các thao tác sẽ được
            lưu trực tiếp vào ứng dụng.
          </p>
          {!loaded && (
            <p role="status">
              Đang mở Calendo… Nếu không tải được, dùng “Mở tab riêng” hoặc quay
              về “Mô phỏng”.
            </p>
          )}
          <iframe
            title="Ứng dụng Calendo trực tiếp"
            src={realUrl}
            onLoad={() => setLoaded(true)}
          />
          <p className="demo-caption">
            Nếu ứng dụng không hiển thị hoặc không đăng nhập được, chọn “Mở tab
            riêng”.
          </p>
        </div>
      ) : (
        <div className="simulation">
          <div className="simulation-main">
            <div className="room-heading">
              <span className="room-symbol">
                <Icon name="calendar" />
              </span>
              <div>
                <h3>Phòng Hướng Dương</h3>
                <p>Tầng 5 · 8 người · Giờ Việt Nam</p>
              </div>
              <span className="sample-label">Dữ liệu mẫu</span>
            </div>
            <div className="time-axis">
              {[9, 10, 11, 12].map((hour) => (
                <span key={hour}>{formatHour(hour)}</span>
              ))}
            </div>
            <div
              className="booking-track"
              aria-label="Lịch phòng từ 09:00 đến 12:00"
            >
              <div className="track-grid" />
              {bookings
                .filter(({ cancelled }) => !cancelled)
                .map((booking) => (
                  <div
                    className="demo-booking"
                    key={booking.id}
                    style={
                      {
                        '--start': `${((booking.start - 9) / 3) * 100}%`,
                        '--length': `${((booking.end - booking.start) / 3) * 100}%`,
                      } as CSSProperties
                    }
                  >
                    <strong>
                      {formatHour(booking.start)}–{formatHour(booking.end)}
                    </strong>
                    <span>{booking.title}</span>
                  </div>
                ))}
              {bookings.every(({ cancelled }) => cancelled) && (
                <span className="track-empty">Cả buổi sáng đang trống</span>
              )}
            </div>
            <div className="booking-history">
              <h4>Các lịch vừa đặt</h4>
              {bookings.length === 0 && (
                <p>Chưa có lịch. Thử đặt 09:00–10:00.</p>
              )}
              {bookings.map((booking) => (
                <div
                  key={booking.id}
                  className={
                    booking.cancelled ? 'history-row cancelled' : 'history-row'
                  }
                >
                  <span>
                    {formatHour(booking.start)}–{formatHour(booking.end)}
                  </span>
                  <span>
                    {booking.cancelled ? 'Đã hủy · giữ lịch sử' : 'Đã xác nhận'}
                  </span>
                  {!booking.cancelled && (
                    <button
                      className="text-button"
                      onClick={() => {
                        setBookings((current) =>
                          current.map((item) =>
                            item.id === booking.id
                              ? { ...item, cancelled: true }
                              : item,
                          ),
                        );
                        setNotice({
                          ok: true,
                          message:
                            'Đã hủy lịch. Bạn có thể đặt lại khung giờ này.',
                        });
                      }}
                    >
                      Hủy lịch
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <form className="demo-form" onSubmit={book}>
            <h3>Chọn giờ họp</h3>
            <label>
              Bắt đầu
              <select
                value={start}
                onChange={(event) => setStart(Number(event.target.value))}
              >
                {hours.slice(0, -1).map((hour) => (
                  <option key={hour} value={hour}>
                    {formatHour(hour)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Kết thúc
              <select
                value={end}
                onChange={(event) => setEnd(Number(event.target.value))}
              >
                {hours.slice(1).map((hour) => (
                  <option key={hour} value={hour}>
                    {formatHour(hour)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="primary-button">
              Xác nhận đặt phòng
            </button>
            <p
              className={notice.ok ? 'demo-notice' : 'demo-notice error'}
              role="status"
              aria-live="polite"
            >
              {notice.message}
            </p>
            <button
              type="button"
              className="text-button reset-button"
              onClick={() => {
                setBookings([]);
                setStart(9);
                setEnd(10);
                setNotice({
                  ok: true,
                  message: 'Đã đặt lại. Chọn một khung giờ để bắt đầu.',
                });
              }}
            >
              Đặt lại mô phỏng
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
