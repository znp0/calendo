import Link from 'next/link';

import { Icon } from '@/components/icon';
import { StudyAnchor } from '@/components/study-anchor';
import { StudyQuestions } from '@/components/study-questions';
import { allSlides, mainSlides, slideHref } from '@/content/slides';

export const metadata = { title: 'Ôn tập kỹ thuật — Calendo' };

export default function StudyPage() {
  const totalSeconds = mainSlides.reduce(
    (total, slide) => total + slide.seconds,
    0,
  );
  return (
    <div className="study-page">
      <StudyAnchor />
      <a href="#study-main" className="skip-link">
        Đến nội dung ôn tập
      </a>
      <header className="study-header">
        <Link className="brand" href="/">
          <span className="brand-mark">
            <Icon name="calendar" />
          </span>
          calendo<span className="brand-period">.</span>
        </Link>
        <nav aria-label="Công cụ ôn tập">
          <Link href="/" className="primary-button">
            Về bài trình chiếu
          </Link>
        </nav>
      </header>
      <main id="study-main" className="study-main">
        <div className="study-intro">
          <span className="section-marker">Góc chuẩn bị</span>
          <h1>
            Hiểu điều mình
            <br />
            đang trình bày.
          </h1>
          <p>
            Lời dẫn, tình huống demo và câu hỏi kỹ thuật để bạn tự tin trao đổi
            với mentor. Dùng code để kiểm chứng câu trả lời, rồi diễn đạt lại
            bằng cách của mình.
          </p>
          <div className="study-meta">
            <span>14 slide chính</span>
            <span>8 phụ lục kỹ thuật</span>
            <span>Khoảng {Math.round(totalSeconds / 60)} phút, gồm demo</span>
          </div>
        </div>
        <nav className="study-navigation" aria-label="Các phần ôn tập">
          <a href="#kich-ban">Kịch bản demo</a>
          <a href="#loi-dan">Lời dẫn từng slide</a>
          <a href="#cau-hoi">Câu hỏi kỹ thuật</a>
        </nav>
        <section id="kich-ban" className="demo-script">
          <div>
            <span className="section-marker">Khoảng 2 phút</span>
            <h2>Chuẩn bị một lượt demo</h2>
            <p>
              Chạy thử trước buổi trình bày. Nếu iframe không dùng được, mở tab
              riêng hoặc tiếp tục bằng mô phỏng.
            </p>
          </div>
          <ol>
            <li>
              <strong>Chuẩn bị.</strong> Chạy presentation ở cổng 3002; Calendo
              ở cổng 3000 trên cùng hostname. Dùng tài khoản và phòng thử, không
              đưa mật khẩu vào slide.
            </li>
            <li>
              <strong>Đặt thành công.</strong> Lọc phòng, chọn ngày tương lai và
              đặt một lịch ngắn. Kiểm tra lịch phòng và danh sách cá nhân.
            </li>
            <li>
              <strong>Tạo xung đột.</strong> Trong mô phỏng, đặt 09:00–10:00 rồi
              thử 09:30–10:30. Giải thích HTTP 409 và chọn lại thời gian.
            </li>
            <li>
              <strong>Đặt nối tiếp.</strong> Chọn 10:00–11:00. Giải thích ý
              nghĩa khoảng [bắt đầu, kết thúc).
            </li>
            <li>
              <strong>Hủy và giữ lịch sử.</strong> Hủy lịch thử, kiểm tra giờ
              trống lại. Nhắc rằng hủy không xóa bản ghi.
            </li>
          </ol>
        </section>
        <section id="loi-dan" className="speaker-guide">
          <div className="study-section-heading">
            <div>
              <span className="section-marker">Luyện mạch kể</span>
              <h2>Lời dẫn theo từng slide</h2>
            </div>
            <span>Gợi ý, không cần học thuộc</span>
          </div>
          <div className="speaker-guide-list">
            {allSlides.map((slide, index) => (
              <details
                id={slide.id}
                className="speaker-guide-item"
                key={slide.id}
              >
                <summary>
                  <span className="guide-index">
                    {index < mainSlides.length
                      ? String(index + 1).padStart(2, '0')
                      : 'PL'}
                  </span>
                  <h3>{slide.title.replaceAll('\n', ' ')}</h3>
                  <span className="guide-time">
                    {slide.seconds > 0
                      ? `${slide.seconds} giây`
                      : 'Khi được hỏi'}
                  </span>
                </summary>
                <div className="guide-content">
                  <p className="guide-message">Thông điệp: {slide.lead}</p>
                  <p>{slide.note}</p>
                  <div className="guide-references">
                    {slide.references.map(({ path, symbol }) => (
                      <p key={path}>
                        <code>{path}</code>
                        <span>{symbol}</span>
                      </p>
                    ))}
                  </div>
                  <a className="text-button" href={slideHref(slide.id)}>
                    Mở slide này
                  </a>
                </div>
              </details>
            ))}
          </div>
        </section>
        <StudyQuestions />
        <aside className="study-principle">
          <h2>Khi câu hỏi vượt ngoài phần đã làm</h2>
          <p>
            Nói rõ điều code hiện tại bảo đảm, điều chưa được kiểm chứng và cách
            bạn sẽ kiểm tra tiếp. Không suy ra công suất hệ thống từ test chức
            năng, không gọi invalidation là realtime và không trình bày tính
            năng tương lai như đã có.
          </p>
        </aside>
      </main>
      <footer className="study-footer">
        Calendo · Tài liệu chuẩn bị nội bộ · Nội dung đối chiếu từ repository
      </footer>
    </div>
  );
}
