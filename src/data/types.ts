import type { Language } from '../i18n';

export type RoomSize = number;

export type RoomStatus = 'open' | 'ready' | 'running' | 'finished' | 'cancelled';

export interface Bilingual {
  en: string;
  bn: string;
}

export interface Notices {
  paused: boolean;
  message: Bilingual | null;
  announcements: { id: string; title: Bilingual; body: Bilingual }[];
}

export interface Room {
  id: string;
  size: RoomSize;
  status: RoomStatus;
  joined: number;
  winners: number;
  entryFee: number;
  mine: boolean;
  fairnessCode: string | null;
  isPrivate: boolean;
  isHost: boolean;
  inviteCode: string | null;
  expiresAt: number | null;
}

export interface Invite {
  roomId: string;
  hostName: string;
  size: number;
  winners: number;
  entryFee: number;
  seatsTaken: number;
  expiresAt: number | null;
  fairnessCode: string | null;
  joined: boolean;
}

export interface Member {
  entryId: string;
  name: string;
  isYou: boolean;
  isHost: boolean;
}

export interface Player {
  name: string;
  phone: string;
  email: string | null;
}

export interface Question {
  number: number;
  text: Record<Language, string>;
  options: Record<Language, readonly string[]>;
}

export interface Answer {
  choice: number | null;
  timeMs: number;
}

export interface LedgerEntry {
  id: number;
  kind: 'signup' | 'entry' | 'refund' | 'adjustment';
  amount: number;
  roomSize: RoomSize | null;
  at: number;
}

export interface Wallet {
  balance: number;
  entries: LedgerEntry[];
}

export interface Standing {
  place: number;
  name: string;
  isPlayer: boolean;
  isWinner: boolean;
  byDraw: boolean;
  points: number;
  correct: number;
  wrong: number | null;
  empty: number | null;
  timeMs: number;
}

export interface DrawProof {
  code: string;
  key: string;
  myNumber: string | null;
  checkFile: string;
}

export interface GameResult {
  id: string;
  roomSize: RoomSize;
  winners: number;
  place: number;
  isWinner: boolean;
  hasWinner: boolean;
  correct: number;
  wrong: number | null;
  empty: number | null;
  points: number;
  timeMs: number;
  standings: Standing[];
  proof: DrawProof | null;
}

export interface ReviewItem {
  question: Question;
  answer: Answer;
  correctChoice: number;
  points: number;
}

export interface HistoryEntry {
  id: string;
  roomSize: RoomSize;
  at: number;
  status: 'finished' | 'cancelled';
  place: number | null;
  correct: number | null;
}
