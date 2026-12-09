import { allSlides, defaultSlide, mainSlides } from '@/content/slides';

export function resolveHash(hash: string): string {
  let id: string;
  try {
    id = decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    return defaultSlide.id;
  }
  return allSlides.some((slide) => slide.id === id) ? id : defaultSlide.id;
}

export function adjacentSlide(id: string, direction: -1 | 1): string {
  const isMain = mainSlides.some((slide) => slide.id === id);
  const slides = isMain ? mainSlides : allSlides.slice(mainSlides.length);
  const index = slides.findIndex((slide) => slide.id === id);
  return (
    slides[Math.max(0, Math.min(slides.length - 1, index + direction))]?.id ??
    defaultSlide.id
  );
}

export function isEditing(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        'input, textarea, select, button, a, [contenteditable="true"], [role="dialog"]',
      ),
    )
  );
}
