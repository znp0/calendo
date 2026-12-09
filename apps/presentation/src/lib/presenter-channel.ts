import { findSlide } from '@/content/slides';

export const PRESENTER_CHANNEL = 'calendo-presentation-presenter';

export type PresenterMessage =
  | { kind: 'request'; session: string | null }
  | { kind: 'state'; session: string; slideId: string; connected: boolean }
  | { kind: 'navigate'; session: string; slideId: string };

export function isPresenterMessage(value: unknown): value is PresenterMessage {
  if (
    !value ||
    typeof value !== 'object' ||
    !('kind' in value) ||
    !('session' in value)
  ) {
    return false;
  }
  if (value.kind === 'request') {
    return value.session === null || typeof value.session === 'string';
  }
  if (
    typeof value.session !== 'string' ||
    !('slideId' in value) ||
    typeof value.slideId !== 'string' ||
    !findSlide(value.slideId)
  ) {
    return false;
  }
  if (value.kind === 'navigate') {
    return true;
  }
  return (
    value.kind === 'state' &&
    'connected' in value &&
    typeof value.connected === 'boolean'
  );
}
