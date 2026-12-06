import { create } from 'zustand';
import { choose, connectionChanged, idleState, openRoom, receive, type GameState } from './engine';
import type { ServerMessage } from './protocol';

type Sender = (position: number, choice: number) => boolean;

interface GameStore extends GameState {
  sender: Sender | null;
  leaving: boolean;
  setLeaving: (leaving: boolean) => void;
  open: (roomId: string) => void;
  receive: (message: ServerMessage) => void;
  choose: (choice: number, online: boolean) => void;
  disconnected: () => void;
  end: (phase: 'refused' | 'signedOut') => void;
  attach: (sender: Sender | null) => void;
  tick: () => void;
  reset: () => void;
}

export const useGame = create<GameStore>()((set, get) => ({
  ...idleState,
  sender: null,
  leaving: false,
  setLeaving: (leaving) => set({ leaving }),
  open: (roomId) => set({ ...openRoom(roomId, Date.now()), leaving: false }),
  receive: (message) =>
    set((state) => {
      const ownExit = message.type === 'removed' || message.type === 'cancelled';
      return state.leaving && ownExit ? state : receive(state, message, Date.now());
    }),
  choose: (choice, online) => {
    const state = get();
    const next = choose(state, choice, Date.now(), online);
    if (next !== state && next.pick && state.sender?.(next.pick.position, choice)) {
      set({ now: next.now, pick: next.pick });
    }
  },
  disconnected: () => set((state) => connectionChanged(state, false)),
  end: (phase) =>
    set((state) =>
      state.leaving && phase === 'refused' ? { connected: false } : { phase, connected: false },
    ),
  attach: (sender) => set({ sender }),
  tick: () => set({ now: Date.now() }),
  reset: () => set({ ...idleState, leaving: false }),
}));
