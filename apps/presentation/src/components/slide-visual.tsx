'use client';

import { useState } from 'react';

import { Demo } from '@/components/demo';
import { Icon } from '@/components/icon';
import type { Slide } from '@/content/slides';

export function CalendarFigure({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`calendar-figure${compact ? ' compact' : ''}`}
      role="img"
      aria-label="Lịch minh họa: hai cuộc họp nối tiếp 09:00–10:00 và 10:00–11:00 được chấp nhận; lịch 09:30–10:30 bị trùng"
    >
      <div className="figure-heading">
        <Icon name="calendar" />
        <span>Lịch phòng trong một buổi sáng</span>
      </div>
      <div className="calendar-hours">
        <span>09:00</span>
        <span>10:00</span>
        <span>11:00</span>
      </div>
      <div className="calendar-lane">
        <div className="time-block blue">
          <strong>Họp dự án</strong>
          <span>09:00–10:00</span>
        </div>
        <div className="time-block pale">
          <strong>Họp kế tiếp</strong>
          <span>10:00–11:00</span>
        </div>
      </div>
      {!compact && (
        <>
          <div className="calendar-lane conflict-lane">
            <div className="time-block coral">
              <strong>Khung giờ bị trùng</strong>
              <span>09:30–10:30</span>
            </div>
          </div>
          <div className="calendar-legend">
            <span>
              <i className="legend-blue" />
              Nối tiếp: đặt được
            </span>
            <span>
              <i className="legend-coral" />
              Trùng giờ: bị từ chối
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function DataConnection({ label }: { label: string }) {
  return (
    <div className="connection">
      <span>{label}</span>
      <div className="connection-line" aria-hidden="true">
        <i className="connection-packet" />
        <i className="connection-packet" />
        <i className="connection-packet" />
      </div>
    </div>
  );
}

function Architecture() {
  return (
    <div
      className="architecture-figure"
      aria-label="Luồng dữ liệu từ trình duyệt qua Next.js và NestJS đến PostgreSQL"
    >
      <div className="architecture-client">
        <span className="browser-dots">
          <i />
          <i />
          <i />
        </span>
        <span>Trình duyệt</span>
        <strong>Next.js</strong>
        <p>Giao diện và tương tác</p>
      </div>
      <DataConnection label="REST · /api/v1" />
      <div className="architecture-server">
        <span>Xử lý nghiệp vụ và phân quyền</span>
        <strong>NestJS</strong>
        <p>Controller · Service · DTO</p>
        <div className="prisma-label">Prisma · transaction</div>
      </div>
      <DataConnection label="Truy vấn dữ liệu" />
      <div className="architecture-database">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <ellipse cx="50" cy="20" rx="38" ry="13" />
          <path d="M12 20v55c0 17 76 17 76 0V20M12 47c0 17 76 17 76 0" />
        </svg>
        <strong>PostgreSQL</strong>
        <p>Dữ liệu · Session · Ràng buộc</p>
      </div>
      <div className="architecture-boundary">
        Backend kiểm tra quyền và quy tắc đặt lịch; database ngăn các lịch trùng
        giờ.
      </div>
    </div>
  );
}

function DataModel() {
  return (
    <div className="data-model">
      <div className="entity">
        <span>Người tổ chức</span>
        <h3>Người dùng</h3>
        <code>
          id
          <br />
          name · email
          <br />
          role · status
        </code>
      </div>
      <div className="relation">
        <span>1</span>
        <i />
        <span>n</span>
      </div>
      <div className="entity entity-booking">
        <span>Thông tin cuộc họp</span>
        <h3>Lịch đặt</h3>
        <code>
          organizerId · roomId
          <br />
          startsAt · endsAt
          <br />
          CONFIRMED / CANCELLED
        </code>
      </div>
      <div className="relation">
        <span>n</span>
        <i />
        <span>1</span>
      </div>
      <div className="entity">
        <span>Nơi diễn ra cuộc họp</span>
        <h3>Phòng</h3>
        <code>
          id · name
          <br />
          location · capacity
          <br />
          amenities · status
        </code>
      </div>
      <p className="diagram-footnote">
        Các bản ghi liên kết bằng khóa ngoại. Lịch sử được giữ lại khi tài khoản
        hoặc phòng ngừng hoạt động.
      </p>
    </div>
  );
}

function RaceFigure({ printable }: { printable: boolean }) {
  const [raced, setRaced] = useState(false);
  const visible = printable || raced;
  return (
    <div className={`race-figure${visible ? ' is-raced' : ''}`}>
      <div className="race-requests">
        <div>
          <span className="avatar-letter">A</span>
          <strong>An</strong>
          <span>09:00–10:00</span>
          <span className="race-result">
            {visible ? '201 · Đã xác nhận' : 'Đang thấy phòng trống'}
          </span>
        </div>
        <div>
          <span className="avatar-letter coral-avatar">B</span>
          <strong>Bình</strong>
          <span>09:30–10:30</span>
          <span className="race-result rejected">
            {visible ? '409 · Xung đột' : 'Cũng thấy phòng trống'}
          </span>
        </div>
      </div>
      <div className="race-bridge">
        <i />
        <span>
          {visible
            ? 'Transaction + khóa phòng + constraint'
            : 'Hai yêu cầu, cùng một phòng'}
        </span>
        <i />
      </div>
      <div className="race-database">
        <Icon name="calendar" />
        <strong>Phòng Hướng Dương</strong>
        <span>
          {visible
            ? 'Chỉ một lịch được xác nhận'
            : 'Chưa có ai đặt vào khung giờ này'}
        </span>
      </div>
      {!printable && (
        <button
          className="primary-button"
          onClick={() => setRaced((current) => !current)}
        >
          <Icon name={raced ? 'return' : 'play'} />
          {raced ? 'Đặt lại tình huống' : 'Gửi hai yêu cầu'}
        </button>
      )}
      <p className="diagram-footnote">
        Đây là tình huống minh họa; yêu cầu được xác nhận tùy vào thứ tự xử lý.
      </p>
    </div>
  );
}

export function Points({ slide }: { slide: Slide }) {
  return (
    <dl className="slide-points">
      {slide.points.map((point) => (
        <div key={point.title}>
          <dt>{point.title}</dt>
          <dd>{point.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SlideVisual({
  slide,
  printable = false,
}: {
  slide: Slide;
  printable?: boolean;
}) {
  switch (slide.visual) {
    case 'cover':
      return (
        <div className="cover-signature">
          <span className="signature-line" />
          <span>Dự án quản lý phòng họp nội bộ</span>
          <span>Chức năng, kiến trúc và kiểm thử</span>
        </div>
      );
    case 'problem':
    case 'roles':
    case 'scope':
      return <Points slide={slide} />;
    case 'journey':
      return (
        <ol className="journey">
          {slide.points.map(({ title, text }, index) => (
            <li key={title}>
              <span className="step-index">{index + 1}</span>
              <div>
                <strong>{title}</strong>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      );
    case 'demo':
      return printable ? (
        <>
          <CalendarFigure />
          <p className="diagram-footnote">
            Demo: đặt lịch, thử lịch trùng, đặt nối tiếp, hủy và đặt lại khung
            giờ.
          </p>
        </>
      ) : (
        <Demo />
      );
    case 'architecture':
      return <Architecture />;
    case 'data':
      return <DataModel />;
    case 'race':
      return <RaceFigure printable={printable} />;
    case 'constraint':
      return (
        <>
          <CalendarFigure />
          <Points slide={slide} />
        </>
      );
    case 'atomic':
      return (
        <>
          <div className="atomic-flow">
            <div>
              <span>Lịch hiện tại</span>
              <strong>09:00–10:00</strong>
            </div>
            <span className="atomic-operator">+</span>
            <div>
              <span>Muốn đổi sang</span>
              <strong>Khung giờ đã có người đặt</strong>
            </div>
            <span className="atomic-operator">=</span>
            <div className="atomic-preserved">
              <Icon name="check" />
              <strong>Giữ nguyên lịch cũ</strong>
            </div>
          </div>
          <Points slide={slide} />
        </>
      );
    case 'security':
      return (
        <>
          <div className="security-pair">
            <div>
              <Icon name="book" />
              <span>Kiểm tra phiên và CSRF token</span>
              <strong>Session + CSRF</strong>
              <p>Kiểm tra quyền ở backend</p>
            </div>
            <div>
              <Icon name="calendar" />
              <span>Giờ họp</span>
              <strong>02:00 UTC = 09:00 VN</strong>
              <p>Nhập và xem lịch theo giờ Việt Nam</p>
            </div>
          </div>
          <Points slide={slide} />
        </>
      );
    case 'quality':
      return (
        <>
          <div className="test-stack">
            <div>
              <strong>Trình duyệt</strong>
              <span>Luồng sử dụng trên desktop và mobile</span>
            </div>
            <div>
              <strong>API + PostgreSQL</strong>
              <span>Phân quyền · Yêu cầu đồng thời · Rollback</span>
            </div>
            <div>
              <strong>Unit & component</strong>
              <span>Xử lý logic và phản hồi trên giao diện</span>
            </div>
          </div>
          <Points slide={slide} />
        </>
      );
    case 'closing':
      return <Points slide={slide} />;
    case 'technical':
      return (
        <div
          className={slide.code ? 'technical-body with-code' : 'technical-body'}
        >
          <Points slide={slide} />
          {slide.code && (
            <pre className="code-panel">
              <code>{slide.code}</code>
            </pre>
          )}
        </div>
      );
  }
}
