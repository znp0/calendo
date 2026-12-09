'use client';

import { useCallback, useEffect, useRef } from 'react';

import { resolveHash } from '@/lib/navigation';
import { isPresenterMessage, PRESENTER_CHANNEL } from '@/lib/presenter-channel';

function getSession() {
  try {
    const previous = sessionStorage.getItem(PRESENTER_CHANNEL);
    if (previous) {
      return previous;
    }
    const id = crypto.randomUUID();
    sessionStorage.setItem(PRESENTER_CHANNEL, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function useStagePresenter(slideId: string, go: (id: string) => void) {
  const session = useRef('');
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    session.current = getSession();
    const connection = new BroadcastChannel(PRESENTER_CHANNEL);
    channel.current = connection;
    const publish = () =>
      connection.postMessage({
        kind: 'state',
        session: session.current,
        slideId: resolveHash(window.location.hash),
        connected: true,
      });
    const disconnect = () =>
      connection.postMessage({
        kind: 'state',
        session: session.current,
        slideId: resolveHash(window.location.hash),
        connected: false,
      });
    connection.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (!isPresenterMessage(data)) {
        return;
      }
      if (
        data.kind === 'request' &&
        (data.session === null || data.session === session.current)
      ) {
        publish();
      } else if (data.kind === 'navigate' && data.session === session.current) {
        go(data.slideId);
      }
    };
    publish();
    window.addEventListener('pagehide', disconnect);
    window.addEventListener('pageshow', publish);
    return () => {
      disconnect();
      window.removeEventListener('pagehide', disconnect);
      window.removeEventListener('pageshow', publish);
      channel.current = null;
      connection.close();
    };
  }, [go]);

  useEffect(() => {
    channel.current?.postMessage({
      kind: 'state',
      session: session.current,
      slideId,
      connected: true,
    });
  }, [slideId]);

  return useCallback(() => {
    const url = `/presenter?session=${encodeURIComponent(session.current)}#${resolveHash(window.location.hash)}`;
    const view = window.open(
      url,
      'calendo-presenter',
      'popup,width=1120,height=800',
    );
    view?.focus();
    return Boolean(view);
  }, []);
}
