'use client';

import { gsap } from 'gsap';
import dynamic from 'next/dynamic';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { Icon } from '@/components/icon';
import { Overlay } from '@/components/overlay';
import { useStagePresenter } from '@/components/use-stage-presenter';
import { CalendarFigure, SlideVisual } from '@/components/slide-visual';
import {
  allSlides,
  appendixSlides,
  defaultSlide,
  findSlide,
  mainSlides,
} from '@/content/slides';
import { adjacentSlide, isEditing, resolveHash } from '@/lib/navigation';

const RoomScene = dynamic(() => import('@/components/room-scene'), {
  ssr: false,
  loading: () => (
    <div className="scene-loading" role="status">
      Đang dựng không gian…
    </div>
  ),
});

function subscribeHash(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}
function subscribeMedia(callback: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
function subscribeVisibility(callback: () => void) {
  document.addEventListener('visibilitychange', callback);
  return () => document.removeEventListener('visibilitychange', callback);
}
const emptyHash = () => '';
const getHash = () => window.location.hash;
const getMedia = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const getHidden = () => document.hidden;
const serverFalse = () => false;

export function Deck() {
  const hash = useSyncExternalStore(subscribeHash, getHash, emptyHash);
  const systemReduced = useSyncExternalStore(
    subscribeMedia,
    getMedia,
    serverFalse,
  );
  const hidden = useSyncExternalStore(
    subscribeVisibility,
    getHidden,
    serverFalse,
  );
  const [contentsOpen, setContentsOpen] = useState(false);
  const [returnTo, setReturnTo] = useState(defaultSlide.id);
  const [message, setMessage] = useState('');
  const article = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef(defaultSlide.id);
  const slide = findSlide(resolveHash(hash)) ?? defaultSlide;
  const mainIndex = mainSlides.findIndex(({ id }) => id === slide.id);
  const appendix = mainIndex < 0;
  const reduced = systemReduced;
  const index = allSlides.findIndex(({ id }) => id === slide.id);
  const chapterSlides = appendix ? appendixSlides : mainSlides;
  const position = chapterSlides.findIndex(({ id }) => id === slide.id);
  const go = useCallback((id: string) => {
    const currentId = resolveHash(window.location.hash);
    if (
      mainSlides.some((item) => item.id === currentId) &&
      appendixSlides.some((item) => item.id === id)
    ) {
      setReturnTo(currentId);
    }
    window.location.hash = id;
    setContentsOpen(false);
  }, []);
  const openPresenter = useStagePresenter(slide.id, go);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
      setMessage('');
    } catch {
      setMessage(
        'Trình duyệt chưa cho mở toàn màn hình. Bạn vẫn có thể tiếp tục trình chiếu.',
      );
    }
  }, []);

  useLayoutEffect(() => {
    if (!content.current) {
      return;
    }
    const oldIndex = allSlides.findIndex(({ id }) => id === previous.current);
    const direction = index < oldIndex ? -1 : 1;
    previous.current = slide.id;
    const context = gsap.context(() => {
      if (reduced) {
        gsap.set('[data-reveal]', {
          opacity: 1,
          y: 0,
          clearProps: 'transform',
        });
        return;
      }
      gsap.fromTo(
        '[data-reveal]',
        { opacity: 0, y: direction * 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'transform',
        },
      );
    }, content);
    content.current.scrollTop = 0;
    article.current?.focus({ preventScroll: true });
    return () => context.revert();
  }, [slide.id, reduced, index]);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        contentsOpen ||
        (event.target instanceof Element &&
          event.target.closest(
            'input, textarea, select, [contenteditable="true"]',
          ))
      ) {
        return;
      }
      const shortcut = event.key.toLowerCase();
      if (['p', 'f', 'm'].includes(shortcut)) {
        event.preventDefault();
        if (event.repeat) {
          return;
        }
        if (shortcut === 'p') {
          if (!openPresenter()) {
            setMessage(
              'Trình duyệt đã chặn cửa sổ mới. Cho phép cửa sổ bật lên hoặc mở /presenter riêng.',
            );
          }
        } else if (shortcut === 'f') {
          void toggleFullscreen();
        } else {
          setContentsOpen(true);
        }
        return;
      }
      if (isEditing(event.target)) {
        return;
      }
      const currentId = resolveHash(window.location.hash);
      const currentSlides = mainSlides.some(({ id }) => id === currentId)
        ? mainSlides
        : appendixSlides;
      let destination: string | undefined;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(event.key)) {
        destination = adjacentSlide(currentId, event.shiftKey ? -1 : 1);
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key)) {
        destination = adjacentSlide(currentId, -1);
      } else if (event.key === 'Home') {
        destination = currentSlides[0]?.id;
      } else if (event.key === 'End') {
        destination = currentSlides.at(-1)?.id;
      }
      if (destination) {
        event.preventDefault();
        go(destination);
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [go, contentsOpen, openPresenter, toggleFullscreen]);

  return (
    <>
      <div
        className={`deck visual-${slide.visual}${reduced ? ' reduced-motion' : ''}`}
        data-slide={slide.id}
      >
        <a href="#slide-content" className="skip-link">
          Đến nội dung slide
        </a>
        <header className="deck-header">
          <button
            className="brand"
            onClick={() => go(defaultSlide.id)}
            aria-label="Calendo, về slide mở đầu"
          >
            <span className="brand-mark">
              <Icon name="calendar" />
            </span>
            calendo<span className="brand-period">.</span>
          </button>
          <span className="chapter-label">{slide.chapter}</span>
          <button
            className="deck-menu"
            aria-label="Mục lục"
            aria-keyshortcuts="M"
            onClick={() => setContentsOpen(true)}
          >
            <Icon name="menu" />
          </button>
        </header>
        <div className={`scene-stage shot-${slide.shot}`} aria-hidden="true">
          <div className="scene-model">
            <RoomScene
              shot={slide.shot}
              reduced={reduced}
              paused={hidden || slide.shot === 'hidden'}
            />
          </div>
          <div className="scene-floor-label">
            <span>Phòng Hướng Dương</span>
            <span>8 chỗ · Tầng 5</span>
          </div>
        </div>
        <main ref={content} className="deck-main" id="slide-content">
          <article
            ref={article}
            className="slide"
            tabIndex={-1}
            aria-label={`${appendix ? 'Phụ lục' : 'Slide'} ${position + 1}: ${slide.title.replaceAll('\n', ' ')}`}
          >
            <div className="slide-heading" data-reveal>
              <h1>{slide.title}</h1>
              <p className="slide-lead">{slide.lead}</p>
            </div>
            <div className="slide-body" data-reveal>
              <SlideVisual key={slide.id} slide={slide} />
            </div>
            {(slide.visual === 'cover' || slide.visual === 'closing') && (
              <div className="floating-booking" aria-hidden="true">
                <span className="booking-check">
                  <Icon name="check" />
                </span>
                <div>
                  <strong>Họp dự án</strong>
                  <span>09:00–10:00 · Đã xác nhận</span>
                </div>
              </div>
            )}
          </article>
        </main>
        <footer className="deck-footer">
          <div className="slide-position">
            <span>{String(position + 1).padStart(2, '0')}</span>
            <span className="position-divider">/ {chapterSlides.length}</span>
            <div
              className="deck-progress"
              role="progressbar"
              aria-label="Tiến độ trình chiếu"
              aria-valuemin={1}
              aria-valuemax={chapterSlides.length}
              aria-valuenow={position + 1}
            >
              <span
                style={{
                  width: `${((position + 1) / chapterSlides.length) * 100}%`,
                }}
              />
            </div>
            {appendix && <span className="appendix-label">Phụ lục</span>}
          </div>
          <div className="footer-tools">
            {appendix && (
              <button
                className="text-button return-button"
                aria-label="Về bài chính"
                onClick={() => go(returnTo)}
              >
                <Icon name="return" />
                <span>Về bài chính</span>
              </button>
            )}
            <button
              className="icon-button nav-control"
              aria-label="Slide trước"
              disabled={position === 0}
              onClick={() => go(adjacentSlide(slide.id, -1))}
            >
              <Icon name="previous" />
            </button>
            <button
              className="icon-button nav-control next-control"
              aria-label="Slide sau"
              disabled={position === chapterSlides.length - 1}
              onClick={() => go(adjacentSlide(slide.id, 1))}
            >
              <Icon name="next" />
            </button>
          </div>
        </footer>
        {message && (
          <p className="fullscreen-message" role="status">
            {message}
            <button onClick={() => setMessage('')} aria-label="Đóng thông báo">
              <Icon name="close" />
            </button>
          </p>
        )}
      </div>
      {contentsOpen && (
        <Overlay
          title="Nội dung trình bày"
          onClose={() => setContentsOpen(false)}
        >
          <div className="contents-grid">
            <section>
              <h3>Bài chính · 12–15 phút</h3>
              <ol>
                {mainSlides.map((item, itemIndex) => (
                  <li key={item.id}>
                    <button
                      aria-current={slide.id === item.id ? 'step' : undefined}
                      onClick={() => go(item.id)}
                    >
                      <span>{String(itemIndex + 1).padStart(2, '0')}</span>
                      {item.title.replaceAll('\n', ' ')}
                    </button>
                  </li>
                ))}
              </ol>
            </section>
            <section>
              <h3>Phụ lục kỹ thuật</h3>
              <ul>
                {appendixSlides.map((item) => (
                  <li key={item.id}>
                    <button
                      aria-current={slide.id === item.id ? 'step' : undefined}
                      onClick={() => go(item.id)}
                    >
                      {item.title.replaceAll('\n', ' ')}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </Overlay>
      )}
      <div className="print-deck">
        {allSlides.map((item, itemIndex) => (
          <article
            className={`print-slide visual-${item.visual}`}
            key={item.id}
          >
            <header>
              <span>Calendo · {item.chapter}</span>
              <span>
                {itemIndex + 1} / {allSlides.length}
              </span>
            </header>
            <h2>{item.title.replaceAll('\n', ' ')}</h2>
            <p className="print-lead">{item.lead}</p>
            <SlideVisual slide={item} printable />
            {['cover', 'closing'].includes(item.visual) && (
              <CalendarFigure compact />
            )}
            <div className="print-references">
              {item.references.map(({ path, symbol }) => (
                <p key={path}>
                  {path} · {symbol}
                </p>
              ))}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
