import type { Question, RoomSize } from '../data/types';
import type { QuestionMessage, ServerMessage, StateMessage } from './protocol';

export type Phase =
  | 'idle'
  | 'connecting'
  | 'waiting'
  | 'countdown'
  | 'question'
  | 'finished'
  | 'cancelled'
  | 'refused'
  | 'signedOut';

export interface Pick {
  position: number;
  choice: number | null;
  status: 'sending' | 'received' | 'rejected';
}

export interface GameState {
  phase: Phase;
  roomId: string | null;
  roomSize: RoomSize;
  joined: number;
  connected: boolean;
  now: number;
  countdownEndsAt: number;
  question: Question | null;
  questionEndsAt: number;
  pick: Pick | null;
  answered: number[];
  cancelReason: string | null;
  fairnessCode: string | null;
}

export const idleState: GameState = {
  phase: 'idle',
  roomId: null,
  roomSize: 5,
  joined: 0,
  connected: false,
  now: 0,
  countdownEndsAt: 0,
  question: null,
  questionEndsAt: 0,
  pick: null,
  answered: [],
  cancelReason: null,
  fairnessCode: null,
};

const OVER: readonly Phase[] = ['finished', 'cancelled', 'refused', 'signedOut'];

export function isOver(phase: Phase) {
  return OVER.includes(phase);
}

export function openRoom(roomId: string, now: number): GameState {
  return { ...idleState, phase: 'connecting', roomId, now };
}

function withAnswered(answered: number[], ...positions: number[]) {
  return [...new Set([...answered, ...positions])].sort((a, b) => a - b);
}

function showQuestion(state: GameState, message: QuestionMessage, now: number): GameState {
  const position = message.position;
  const kept = state.pick?.position === position ? state.pick : null;
  const confirmed = state.answered.includes(position);
  let pick = kept;
  if (confirmed && kept?.status !== 'received') {
    pick = { position, choice: kept?.choice ?? null, status: 'received' };
  }
  return {
    ...state,
    phase: 'question',
    now,
    question: { number: position, text: message.text, options: message.options },
    questionEndsAt: now + message.remaining_ms,
    pick,
  };
}

function applySnapshot(state: GameState, message: StateMessage, now: number): GameState {
  const pending = state.pick?.status === 'sending';
  const lost = pending && !message.answered_positions.includes(state.pick!.position);
  const next: GameState = {
    ...state,
    now,
    connected: true,
    roomSize: message.room.size,
    joined: message.room.seats_taken,
    fairnessCode: message.room.fairness_code ?? state.fairnessCode,
    answered: withAnswered(state.answered, ...message.answered_positions),
    pick: lost ? null : state.pick,
  };
  const status = message.room.status;
  if (status === 'open' || status === 'ready') {
    return { ...next, phase: 'waiting' };
  }
  if (message.starts_in_ms !== null) {
    return { ...next, phase: 'countdown', countdownEndsAt: now + message.starts_in_ms };
  }
  if (message.question) {
    return showQuestion(next, message.question, now);
  }
  if (next.pick && next.answered.includes(next.pick.position)) {
    return { ...next, pick: { ...next.pick, status: 'received' } };
  }
  return next;
}

export function receive(state: GameState, message: ServerMessage, now: number): GameState {
  if (isOver(state.phase) || state.phase === 'idle') {
    return state;
  }
  switch (message.type) {
    case 'state':
      return applySnapshot(state, message, now);
    case 'seats':
      return { ...state, joined: message.seats_taken, roomSize: message.size };
    case 'ready':
      return { ...state, joined: state.roomSize };
    case 'countdown':
      return { ...state, phase: 'countdown', now, countdownEndsAt: now + message.starts_in_ms };
    case 'question':
      return showQuestion(state, message, now);
    case 'answer_result': {
      const position = message.position;
      const counted = message.accepted || message.reason === 'duplicate';
      const answered = counted ? withAnswered(state.answered, position) : state.answered;
      if (state.pick?.position !== position) {
        return { ...state, answered };
      }
      return {
        ...state,
        answered,
        pick: { ...state.pick, status: counted ? 'received' : 'rejected' },
      };
    }
    case 'removed':
      return { ...state, phase: 'refused', cancelReason: 'removed' };
    case 'finished':
      return { ...state, phase: 'finished' };
    case 'cancelled':
      return { ...state, phase: 'cancelled', cancelReason: message.reason };
    default:
      return state;
  }
}

export function choose(state: GameState, choice: number, now: number, online: boolean): GameState {
  const { question } = state;
  if (
    !online ||
    !state.connected ||
    state.phase !== 'question' ||
    !question ||
    now >= state.questionEndsAt ||
    state.pick ||
    state.answered.includes(question.number)
  ) {
    return state;
  }
  return { ...state, now, pick: { position: question.number, choice, status: 'sending' } };
}

export function connectionChanged(state: GameState, connected: boolean): GameState {
  return state.connected === connected ? state : { ...state, connected };
}
