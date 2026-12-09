import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="not-found">
      <span className="section-marker">Calendo</span>
      <h1>Trang này chưa có.</h1>
      <p>Quay lại bài trình chiếu hoặc mở trang ôn tập để tiếp tục.</p>
      <nav>
        <Link className="primary-button" href="/">
          Bài trình chiếu
        </Link>
        <Link className="text-button" href="/study">
          Trang ôn tập
        </Link>
      </nav>
    </main>
  );
}
