import { API_URL } from '../api/client';
import type { ServerMessage } from './protocol';

const PING_EVERY_MS = 10000;
const SILENCE_LIMIT_MS = 25000;
const FIRST_RETRY_MS = 500;
const LONGEST_RETRY_MS = 5000;
const THROTTLED_RETRY_MS = 15000;

export const CLOSE_SIGNED_OUT = 4401;
export const CLOSE_NOT_MEMBER = 4403;
export const CLOSE_THROTTLED = 4429;

export interface GameHandlers {
  message: (message: ServerMessage) => void;
  disconnected: () => void;
  refused: () => void;
  signedOut: () => void;
}

export interface GameLink {
  answer: (position: number, choice: number) => boolean;
  close: () => void;
}

export function gameAddress(roomId: string) {
  return `${API_URL.replace(/^http/, 'ws')}/ws/game/${encodeURIComponent(roomId)}`;
}

export function connectToGame(
  roomId: string,
  handlers: GameHandlers,
  createSocket: (url: string) => WebSocket = (url) => new WebSocket(url),
): GameLink {
  let socket: WebSocket | null = null;
  let stopped = false;
  let attempts = 0;
  let lastHeard = 0;
  let retryTimer: number | undefined;
  let pingTimer: number | undefined;

  const stop = () => {
    stopped = true;
    window.clearTimeout(retryTimer);
    window.clearInterval(pingTimer);
    window.removeEventListener('online', reconnectNow);
    window.removeEventListener('offline', drop);
  };

  const release = () => {
    const current = socket;
    socket = null;
    window.clearInterval(pingTimer);
    if (current) {
      current.onopen = null;
      current.onmessage = null;
      current.onclose = null;
    }
    return current;
  };

  const retry = (delay?: number) => {
    window.clearTimeout(retryTimer);
    const backoff = Math.min(LONGEST_RETRY_MS, FIRST_RETRY_MS * 2 ** attempts);
    attempts += 1;
    retryTimer = window.setTimeout(open, delay ?? backoff + Math.random() * 250);
  };

  function drop() {
    const current = release();
    if (current && !stopped) {
      current.close();
      handlers.disconnected();
      retry();
    }
  }

  function reconnectNow() {
    if (!stopped && !socket) {
      window.clearTimeout(retryTimer);
      attempts = 0;
      open();
    }
  }

  function open() {
    if (stopped) {
      return;
    }
    const current = createSocket(gameAddress(roomId));
    socket = current;
    lastHeard = Date.now();
    current.onopen = () => {
      pingTimer = window.setInterval(() => {
        if (Date.now() - lastHeard > SILENCE_LIMIT_MS) {
          drop();
        } else if (current.readyState === WebSocket.OPEN) {
          current.send(JSON.stringify({ type: 'ping' }));
        }
      }, PING_EVERY_MS);
    };
    current.onmessage = (event) => {
      lastHeard = Date.now();
      attempts = 0;
      const message = JSON.parse(String(event.data)) as ServerMessage;
      if (['finished', 'cancelled', 'removed'].includes(message.type)) {
        stop();
      }
      handlers.message(message);
    };
    current.onclose = (event) => {
      release();
      if (stopped) {
        return;
      }
      handlers.disconnected();
      if (event.code === CLOSE_SIGNED_OUT) {
        stop();
        handlers.signedOut();
      } else if (event.code === CLOSE_NOT_MEMBER) {
        stop();
        handlers.refused();
      } else {
        retry(event.code === CLOSE_THROTTLED ? THROTTLED_RETRY_MS : undefined);
      }
    };
  }

  window.addEventListener('online', reconnectNow);
  window.addEventListener('offline', drop);
  open();

  return {
    answer(position, choice) {
      if (socket?.readyState !== WebSocket.OPEN) {
        return false;
      }
      socket.send(JSON.stringify({ type: 'answer', position, choice }));
      return true;
    },
    close() {
      stop();
      release()?.close(1000);
    },
  };
}
