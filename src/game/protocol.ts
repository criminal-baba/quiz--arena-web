import type { RoomSize, RoomStatus } from '../data/types';

export interface QuestionMessage {
  type: 'question';
  position: number;
  total: number;
  text: { en: string; bn: string };
  options: { en: string[]; bn: string[] };
  window_ms: number;
  remaining_ms: number;
}

export interface StateMessage {
  type: 'state';
  room: {
    id: string;
    size: RoomSize;
    status: RoomStatus;
    seats_taken: number;
    winner_places: number;
    fairness_code?: string | null;
  };
  answered_positions: number[];
  starts_in_ms: number | null;
  question: QuestionMessage | null;
}

export type ServerMessage =
  | StateMessage
  | QuestionMessage
  | { type: 'seats'; seats_taken: number; size: RoomSize }
  | { type: 'ready' }
  | { type: 'removed' }
  | { type: 'countdown'; starts_in_ms: number }
  | {
      type: 'answer_result';
      position: number;
      accepted: boolean;
      reason: 'early' | 'late' | 'duplicate' | 'closed' | null;
    }
  | { type: 'finished' }
  | { type: 'cancelled'; reason: string }
  | { type: 'error'; code: string }
  | { type: 'pong' };
