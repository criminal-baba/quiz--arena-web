import { describe, expect, it } from 'vitest';
import { choose, connectionChanged, openRoom, receive, type GameState } from './engine';
import type { QuestionMessage, ServerMessage, StateMessage } from './protocol';

const question = (position: number, remaining = 5000): QuestionMessage => ({
  type: 'question',
  position,
  total: 15,
  text: { en: `Question ${position}`, bn: `প্রশ্ন ${position}` },
  options: { en: ['a', 'b', 'c', 'd'], bn: ['ক', 'খ', 'গ', 'ঘ'] },
  window_ms: 5000,
  remaining_ms: remaining,
});

const snapshot = (changes: Partial<StateMessage> = {}, status = 'running'): StateMessage => ({
  type: 'state',
  room: {
    id: 'room',
    size: 5,
    status: status as StateMessage['room']['status'],
    seats_taken: 5,
    winner_places: 2,
  },
  answered_positions: [],
  starts_in_ms: null,
  question: null,
  ...changes,
});

const play = (messages: ServerMessage[], state = openRoom('room', 0), now = 0) =>
  messages.reduce<GameState>((current, message) => receive(current, message, now), state);

const atQuestion = (position = 1) => play([snapshot({ question: question(position) })]);

describe('game state', () => {
  it('waits with the live seat count, then counts down on server time', () => {
    const waiting = play([snapshot({}, 'open'), { type: 'seats', seats_taken: 3, size: 5 }]);
    expect(waiting).toMatchObject({ phase: 'waiting', joined: 3, connected: true });
    const counting = receive(waiting, { type: 'countdown', starts_in_ms: 10000 }, 500);
    expect(counting).toMatchObject({ phase: 'countdown', countdownEndsAt: 10500 });
  });

  it('takes the time left from the server, also when joining late', () => {
    const state = receive(openRoom('room', 0), snapshot({ question: question(4, 1200) }), 9000);
    expect(state).toMatchObject({ phase: 'question', questionEndsAt: 10200 });
    expect(state.question?.number).toBe(4);
  });

  it('shows an answer as received only after the server confirms it', () => {
    const picked = choose(atQuestion(), 2, 100, true);
    expect(picked.pick).toEqual({ position: 1, choice: 2, status: 'sending' });
    const confirmed = receive(
      picked,
      { type: 'answer_result', position: 1, accepted: true, reason: null },
      200,
    );
    expect(confirmed.pick?.status).toBe('received');
    expect(confirmed.answered).toEqual([1]);
  });

  it('marks a late answer as not counted', () => {
    const state = receive(
      choose(atQuestion(), 0, 100, true),
      { type: 'answer_result', position: 1, accepted: false, reason: 'late' },
      200,
    );
    expect(state.pick?.status).toBe('rejected');
    expect(state.answered).toEqual([]);
  });

  it('accepts one answer, and none when closed, offline or disconnected', () => {
    const open = atQuestion();
    const first = choose(open, 1, 100, true);
    expect(choose(first, 2, 200, true)).toBe(first);
    expect(choose(open, 1, 5000, true)).toBe(open);
    expect(choose(open, 1, 100, false)).toBe(open);
    const dropped = connectionChanged(open, false);
    expect(choose(dropped, 1, 100, true)).toBe(dropped);
  });

  it('lets the player answer again when a sent answer never arrived', () => {
    const sent = choose(atQuestion(), 1, 100, true);
    const back = receive(
      connectionChanged(sent, false),
      snapshot({ question: question(1, 3000) }),
      2000,
    );
    expect(back.pick).toBeNull();
    expect(choose(back, 3, 2100, true).pick?.choice).toBe(3);
  });

  it('keeps an answer locked when the server already has it', () => {
    const sent = choose(atQuestion(), 1, 100, true);
    const back = receive(
      sent,
      snapshot({ answered_positions: [1], question: question(1, 3000) }),
      2000,
    );
    expect(back.pick).toEqual({ position: 1, choice: 1, status: 'received' });
    const reloaded = play([snapshot({ answered_positions: [1], question: question(1) })]);
    expect(reloaded.pick).toEqual({ position: 1, choice: null, status: 'received' });
    expect(choose(reloaded, 0, 100, true)).toBe(reloaded);
  });

  it('clears the pick for the next question and remembers what was answered', () => {
    const state = play(
      [{ type: 'answer_result', position: 1, accepted: true, reason: null }, question(2)],
      choose(atQuestion(), 1, 100, true),
    );
    expect(state.pick).toBeNull();
    expect(state.answered).toEqual([1]);
  });

  it('stays ended after the game finishes or is cancelled', () => {
    const finished = play([{ type: 'finished' }], atQuestion());
    expect(play([question(2)], finished)).toBe(finished);
    const cancelled = play([{ type: 'cancelled', reason: 'game_interrupted' }], atQuestion());
    expect(cancelled).toMatchObject({ phase: 'cancelled', cancelReason: 'game_interrupted' });
  });
});

describe('private rooms and the fairness code', () => {
  it('keeps the fairness code from the first snapshot', () => {
    const first = play([
      snapshot({ room: { ...snapshot({}, 'open').room, fairness_code: 'code-1' } }, 'open'),
    ]);
    expect(first.fairnessCode).toBe('code-1');
    const again = receive(first, snapshot({}, 'open'), 10);
    expect(again.fairnessCode).toBe('code-1');
  });

  it('turns a removal into a refused state with the reason', () => {
    const state = play([{ type: 'removed' }], play([snapshot({}, 'open')]));
    expect(state).toMatchObject({ phase: 'refused', cancelReason: 'removed' });
  });

  it('shows the host closing the room as a cancellation', () => {
    const state = play([{ type: 'cancelled', reason: 'host_left' }], play([snapshot({}, 'open')]));
    expect(state).toMatchObject({ phase: 'cancelled', cancelReason: 'host_left' });
  });

  it('uses the seat count of rooms that are not 5, 10, 20, 50 or 100', () => {
    const state = play([
      snapshot({ room: { ...snapshot({}, 'open').room, size: 7, seats_taken: 3 } }, 'open'),
      { type: 'seats', seats_taken: 4, size: 7 },
    ]);
    expect(state).toMatchObject({ roomSize: 7, joined: 4, phase: 'waiting' });
  });
});
