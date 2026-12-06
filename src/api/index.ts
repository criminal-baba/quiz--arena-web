import type {
  GameResult,
  HistoryEntry,
  Invite,
  LedgerEntry,
  Member,
  Notices,
  Player,
  ReviewItem,
  Room,
  RoomSize,
  RoomStatus,
  Wallet,
} from '../data/types';
import { QUESTION_MS } from '../game/rules';
import { ApiError, get, post, setCsrfToken } from './client';

interface WireNotices {
  maintenance: { on: boolean; message_en: string | null; message_bn: string | null };
  announcements: {
    id: string;
    title_en: string;
    title_bn: string;
    body_en: string;
    body_bn: string;
  }[];
}

interface WireUser {
  display_name: string;
  phone: string | null;
  email: string | null;
}

interface WireRoom {
  id: string;
  size: RoomSize;
  status: RoomStatus;
  entry_fee: number;
  seats_taken: number;
  winner_places: number;
  joined: boolean;
  fairness_code: string | null;
  expires_at: string | null;
  is_private: boolean;
  is_host: boolean;
  invite_code: string | null;
}

interface WireInvite {
  room_id: string;
  host_name: string;
  size: number;
  winner_places: number;
  entry_fee: number;
  seats_taken: number;
  expires_at: string | null;
  fairness_code: string | null;
  joined: boolean;
}

interface WireMembers {
  players: { entry_id: string; display_name: string; is_you: boolean; is_host: boolean }[];
}

interface WireEntry {
  sequence: number;
  amount: number;
  kind: 'signup_grant' | 'entry_charge' | 'entry_refund' | 'admin_adjustment';
  room_size: RoomSize | null;
  created_at: string;
}

interface WireResults {
  room_id: string;
  size: RoomSize;
  winner_places: number;
  results: {
    rank: number;
    display_name: string;
    correct_count: number;
    score: number;
    total_time_ms: number;
    is_you: boolean;
    is_winner: boolean;
    wrong_count: number | null;
    unanswered_count: number | null;
    decided_by_draw: boolean;
    draw_number: string | null;
  }[];
  draw: { fairness_code: string; secret_key: string } | null;
}

interface WireReview {
  questions: {
    position: number;
    text_en: string;
    text_bn: string;
    options_en: string[];
    options_bn: string[];
    correct_index: number;
    your_choice: number | null;
    elapsed_ms: number | null;
    points: number;
  }[];
}

interface WireHistory {
  items: {
    room_id: string;
    size: RoomSize;
    status: 'finished' | 'cancelled';
    ended_at: string | null;
    rank: number | null;
    correct_count: number | null;
  }[];
}

const entryKinds: Record<WireEntry['kind'], LedgerEntry['kind']> = {
  signup_grant: 'signup',
  entry_charge: 'entry',
  entry_refund: 'refund',
  admin_adjustment: 'adjustment',
};

const toPlayer = (user: WireUser): Player => ({
  name: user.display_name,
  phone: user.phone ?? '',
  email: user.email,
});

const toRoom = (room: WireRoom): Room => ({
  id: room.id,
  size: room.size,
  status: room.status,
  joined: room.seats_taken,
  winners: room.winner_places,
  entryFee: room.entry_fee,
  mine: room.joined,
  fairnessCode: room.fairness_code,
  isPrivate: Boolean(room.is_private),
  isHost: Boolean(room.is_host),
  inviteCode: room.invite_code ?? null,
  expiresAt: room.expires_at ? Date.parse(room.expires_at) : null,
});

const segment = (value: string) => encodeURIComponent(value);

export const api = {
  async me(): Promise<Player | null> {
    try {
      return toPlayer(await get<WireUser>('/me'));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        return null;
      }
      throw error;
    }
  },

  async login(phone: string, password: string): Promise<Player> {
    const session = await post<{ user: WireUser; csrf_token: string }>('/auth/login', {
      phone,
      password,
    });
    setCsrfToken(session.csrf_token);
    return toPlayer(session.user);
  },

  async logout() {
    await post('/auth/logout');
    setCsrfToken(null);
  },

  async register(details: {
    name: string;
    phone: string;
    password: string;
    email: string;
  }): Promise<string> {
    const started = await post<{ registration_id: string }>('/auth/register', {
      display_name: details.name,
      phone: details.phone,
      password: details.password,
      email: details.email || null,
    });
    return started.registration_id;
  },

  async verify(registrationId: string, code: string) {
    await post('/auth/otp/verify', { registration_id: registrationId, code });
  },

  async resendCode(registrationId: string) {
    await post('/auth/otp/send', { registration_id: registrationId });
  },

  async forgotPassword(phone: string): Promise<string> {
    const started = await post<{ reset_id: string }>('/auth/password/forgot', { phone });
    return started.reset_id;
  },

  async resetPassword(resetId: string, code: string, password: string) {
    await post('/auth/password/reset', { reset_id: resetId, code, new_password: password });
  },

  async getNotices(): Promise<Notices> {
    const data = await get<WireNotices>('/notices');
    const { on, message_en, message_bn } = data.maintenance;
    return {
      paused: on,
      message: message_en && message_bn ? { en: message_en, bn: message_bn } : null,
      announcements: data.announcements.map((item) => ({
        id: item.id,
        title: { en: item.title_en, bn: item.title_bn },
        body: { en: item.body_en, bn: item.body_bn },
      })),
    };
  },

  async listRooms(): Promise<Room[]> {
    return (await get<WireRoom[]>('/rooms')).map(toRoom);
  },

  async joinRoom(id: string, key: string) {
    await post(`/rooms/${segment(id)}/join`, undefined, key);
  },

  async createRoom(size: number, winners: number, key: string): Promise<string> {
    const reply = await post<{ room: WireRoom }>('/rooms/custom', { size, winners }, key);
    return reply.room.id;
  },

  async previewInvite(code: string): Promise<Invite> {
    const invite = await get<WireInvite>(`/rooms/invites/${segment(code)}`);
    return {
      roomId: invite.room_id,
      hostName: invite.host_name,
      size: invite.size,
      winners: invite.winner_places,
      entryFee: invite.entry_fee,
      seatsTaken: invite.seats_taken,
      expiresAt: invite.expires_at ? Date.parse(invite.expires_at) : null,
      fairnessCode: invite.fairness_code,
      joined: invite.joined,
    };
  },

  async joinInvite(code: string, key: string) {
    await post(`/rooms/invites/${segment(code)}/join`, undefined, key);
  },

  async listMembers(roomId: string): Promise<Member[]> {
    const reply = await get<WireMembers>(`/rooms/${segment(roomId)}/members`);
    return reply.players.map((player) => ({
      entryId: player.entry_id,
      name: player.display_name,
      isYou: player.is_you,
      isHost: player.is_host,
    }));
  },

  async removeMember(roomId: string, entryId: string, key: string) {
    await post(`/rooms/${segment(roomId)}/members/${segment(entryId)}/remove`, undefined, key);
  },

  async leaveRoom(id: string, key: string) {
    await post(`/rooms/${segment(id)}/leave`, undefined, key);
  },

  async getWallet(): Promise<Wallet> {
    const wallet = await get<{ balance: number; entries: WireEntry[] }>('/me/coins');
    return {
      balance: wallet.balance,
      entries: wallet.entries.map((entry) => ({
        id: entry.sequence,
        kind: entryKinds[entry.kind],
        amount: entry.amount,
        roomSize: entry.room_size,
        at: Date.parse(entry.created_at),
      })),
    };
  },

  async listHistory(): Promise<HistoryEntry[]> {
    return (await get<WireHistory>('/me/history')).items.map((item) => ({
      id: item.room_id,
      roomSize: item.size,
      at: item.ended_at ? Date.parse(item.ended_at) : Date.now(),
      status: item.status,
      place: item.rank,
      correct: item.correct_count,
    }));
  },

  async getResult(id: string): Promise<GameResult> {
    const data = await get<WireResults>(`/rooms/${segment(id)}/results`);
    const standings = data.results.map((row) => ({
      place: row.rank,
      name: row.display_name,
      isPlayer: row.is_you,
      isWinner: row.is_winner,
      byDraw: row.decided_by_draw,
      points: row.score,
      correct: row.correct_count,
      wrong: row.wrong_count,
      empty: row.unanswered_count,
      timeMs: row.total_time_ms,
    }));
    const mine = data.results.find((row) => row.is_you);
    if (!mine) {
      throw new ApiError(404, 'not_found');
    }
    return {
      id: data.room_id,
      roomSize: data.size,
      winners: data.winner_places,
      place: mine.rank,
      isWinner: mine.is_winner,
      hasWinner: data.results.some((row) => row.is_winner),
      correct: mine.correct_count,
      wrong: mine.wrong_count,
      empty: mine.unanswered_count,
      points: mine.score,
      timeMs: mine.total_time_ms,
      standings,
      proof: data.draw
        ? {
            code: data.draw.fairness_code,
            key: data.draw.secret_key,
            myNumber: mine.draw_number,
            checkFile: JSON.stringify(data, null, 2),
          }
        : null,
    };
  },

  async getReview(id: string): Promise<ReviewItem[]> {
    const data = await get<WireReview>(`/rooms/${segment(id)}/review`);
    return data.questions.map((item) => ({
      question: {
        number: item.position,
        text: { en: item.text_en, bn: item.text_bn },
        options: { en: item.options_en, bn: item.options_bn },
      },
      answer: { choice: item.your_choice, timeMs: item.elapsed_ms ?? QUESTION_MS },
      correctChoice: item.correct_index,
      points: item.points,
    }));
  },
};
