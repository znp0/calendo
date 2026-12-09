'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { Icon } from '@/components/icon';
import {
  appendixSlides,
  defaultSlide,
  findSlide,
  mainSlides,
  slideHref,
} from '@/content/slides';
import { adjacentSlide } from '@/lib/navigation';
import { isPresenterMessage, PRESENTER_CHANNEL } from '@/lib/presenter-channel';

interface Connection {
  slideId: string;
  connected: boolean;
}

export function PresenterConsole() {
  const [state, setState] = useState<Connection>({
    slideId: defaultSlide.id,
    connected: false,
  });
  const channel = useRef<BroadcastChannel | null>(null);
  const session = useRef<string | null>(null);
  const slide = findSlide(state.slideId) ?? defaultSlide;
  const mainIndex = mainSlides.findIndex(({ id }) => id === slide.id);
  const slides = mainIndex < 0 ? appendixSlides : mainSlides;
  const position = slides.findIndex(({ id }) => id === slide.id);
  const next = findSlide(adjacentSlide(slide.id, 1)) ?? slide;

  useEffect(() => {
    session.current = new URLSearchParams(window.location.search).get(
      'session',
    );
    const connection = new BroadcastChannel(PRESENTER_CHANNEL);
    channel.current = connection;
    connection.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (
        !isPresenterMessage(data) ||
        data.kind !== 'state' ||
        (session.current && session.current !== data.session)
      ) {
        return;
      }
      session.current = data.session;
      setState({ slideId: data.slideId, connected: data.connected });
    };
    const request = () =>
      connection.postMessage({ kind: 'request', session: session.current });
    request();
    window.addEventListener('focus', request);
    return () => {
      window.removeEventListener('focus', request);
      channel.current = null;
      connection.close();
    };
  }, []);

  function navigate(id: string) {
    if (session.current && state.connected) {
      channel.current?.postMessage({
        kind: 'navigate',
        session: session.current,
        slideId: id,
      });
    }
  }

  function openStage() {
    session.current = null;
    window.open(slideHref(state.slideId), 'calendo-audience')?.focus();
  }

  return (
    <div className="presenter-page">
      <header className="presenter-header">
        <Link className="brand" href="/presenter">
          calendo<span className="brand-period">.</span>
        </Link>
        <span>Cửa sổ người trình bày</span>
        <Link
          href="/study"
          target="_blank"
          rel="noreferrer"
          className="text-button"
        >
          <Icon name="book" />
          Ôn tập kỹ thuật
        </Link>
      </header>
      <main className="presenter-main">
        <div className="presenter-connection">
          <p role="status">
            {state.connected
              ? 'Đã kết nối với bài chiếu'
              : 'Chưa kết nối với bài chiếu'}
          </p>
          <p>
            Chỉ chia sẻ cửa sổ bài chiếu. Giữ cửa sổ này trên màn hình riêng;
            nếu đang phản chiếu toàn bộ màn hình, người nghe cũng sẽ thấy cửa sổ
            này.
          </p>
          {!state.connected && (
            <button className="primary-button" onClick={openStage}>
              Mở bài chiếu
            </button>
          )}
        </div>
        <div className="presenter-columns">
          <section
            className="presenter-script"
            aria-labelledby="script-heading"
          >
            <div className="presenter-position">
              <span>{slide.chapter}</span>
              <span>
                {position + 1} / {slides.length}
              </span>
            </div>
            <h1 id="script-heading">{slide.title.replaceAll('\n', ' ')}</h1>
            <p className="presenter-message">{slide.lead}</p>
            {slide.seconds > 0 && (
              <p className="note-time">
                Thời lượng gợi ý: {slide.seconds} giây
              </p>
            )}
            <h2>Lời dẫn</h2>
            <p className="presenter-note">{slide.note}</p>
            <Link
              className="text-button"
              href={`/study#${slide.id}`}
              target="_blank"
              rel="noreferrer"
            >
              Ôn tập slide này
            </Link>
          </section>
          <aside className="presenter-sidebar">
            <section className="presenter-up-next">
              <span>Tiếp theo</span>
              <h2>
                {next.id === slide.id
                  ? 'Kết thúc phần này'
                  : next.title.replaceAll('\n', ' ')}
              </h2>
              <p>
                {next.id === slide.id
                  ? 'Có thể mở mục lục để trao đổi thêm.'
                  : next.lead}
              </p>
            </section>
            <nav
              className="presenter-controls"
              aria-label="Điều khiển bài chiếu"
            >
              <button
                className="primary-button"
                disabled={!state.connected || position === 0}
                onClick={() => navigate(adjacentSlide(slide.id, -1))}
              >
                <Icon name="previous" />
                Slide trước
              </button>
              <button
                className="primary-button"
                disabled={!state.connected || position === slides.length - 1}
                onClick={() => navigate(next.id)}
              >
                Slide sau
                <Icon name="next" />
              </button>
            </nav>
            <label className="presenter-jump">
              Chuyển đến slide
              <select
                disabled={!state.connected}
                value={slide.id}
                onChange={(event) => navigate(event.target.value)}
              >
                <optgroup label="Bài chính">
                  {mainSlides.map((item, index) => (
                    <option key={item.id} value={item.id}>
                      {index + 1}. {item.title.replaceAll('\n', ' ')}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Phụ lục kỹ thuật">
                  {appendixSlides.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title.replaceAll('\n', ' ')}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
            <section className="presenter-shortcuts">
              <h2>Phím tắt trên bài chiếu</h2>
              <p>
                <kbd>P</kbd> Mở cửa sổ này
              </p>
              <p>
                <kbd>F</kbd> Bật hoặc thoát toàn màn hình
              </p>
              <p>
                <kbd>M</kbd> Mở mục lục
              </p>
              <p>
                <kbd>←</kbd> <kbd>→</kbd> Chuyển slide
              </p>
            </section>
          </aside>
        </div>
        {slide.references.length > 0 && (
          <section className="presenter-references">
            <h2>Đối chiếu code</h2>
            {slide.references.map(({ path, symbol }) => (
              <p key={path}>
                <code>{path}</code>
                <span>{symbol}</span>
              </p>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
