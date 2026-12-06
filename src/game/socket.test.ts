import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectToGame } from './socket';

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 1;
  sent: string[] = [];
  closedWith: number | undefined;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;

  constructor(public url: string) {
    FakeSocket.all.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close(code?: number) {
    this.closedWith = code ?? 1005;
    this.readyState = 3;
  }

  say(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  drop(code: number) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

const handlers = () => ({
  message: vi.fn(),
  disconnected: vi.fn(),
  refused: vi.fn(),
  signedOut: vi.fn(),
});

const connect = (spies = handlers()) => ({
  spies,
  link: connectToGame('room 1', spies, (url) => new FakeSocket(url) as unknown as WebSocket),
});

const latest = () => FakeSocket.all[FakeSocket.all.length - 1]!;

describe('game connection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.all = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('connects to the room and sends answers', () => {
    const { link } = connect();
    expect(latest().url).toBe('ws://localhost:8000/ws/game/room%201');
    expect(link.answer(3, 2)).toBe(true);
    expect(JSON.parse(latest().sent[0]!)).toEqual({ type: 'answer', position: 3, choice: 2 });
    link.close();
    expect(latest().closedWith).toBe(1000);
  });

  it('reconnects after the connection drops', () => {
    const { link, spies } = connect();
    latest().drop(1006);
    expect(spies.disconnected).toHaveBeenCalledOnce();
    expect(link.answer(1, 0)).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(2);
    link.close();
  });

  it.each([
    [4401, 'signedOut'],
    [4403, 'refused'],
  ] as const)('stops on close code %i', (code, handler) => {
    const { spies } = connect();
    latest().drop(code);
    vi.advanceTimersByTime(60000);
    expect(spies[handler]).toHaveBeenCalledOnce();
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('does not reconnect after the player is removed', () => {
    const { spies } = connect();
    const socket = latest();
    socket.say({ type: 'removed' });
    socket.drop(4403);
    vi.advanceTimersByTime(60000);
    expect(spies.message).toHaveBeenCalledWith({ type: 'removed' });
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('does not reconnect after the game ends', () => {
    const { spies } = connect();
    const socket = latest();
    socket.say({ type: 'finished' });
    socket.drop(1000);
    vi.advanceTimersByTime(60000);
    expect(spies.message).toHaveBeenCalledWith({ type: 'finished' });
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('replaces a connection that has gone silent', () => {
    const { link, spies } = connect();
    latest().onopen?.();
    vi.advanceTimersByTime(31000);
    vi.advanceTimersByTime(1000);
    expect(spies.disconnected).toHaveBeenCalled();
    expect(FakeSocket.all).toHaveLength(2);
    link.close();
  });

  it('drops when the browser goes offline and returns when it is back', () => {
    const { link, spies } = connect();
    window.dispatchEvent(new Event('offline'));
    expect(spies.disconnected).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('online'));
    expect(FakeSocket.all).toHaveLength(2);
    link.close();
  });

  it('stays closed once the player leaves', () => {
    const { link } = connect();
    link.close();
    window.dispatchEvent(new Event('online'));
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(1);
  });
});
