import { beforeEach, describe, expect, it } from 'vitest';
import { useGame } from './store';

describe('game store', () => {
  beforeEach(() => useGame.getState().reset());

  it('shows a removal from the room', () => {
    useGame.getState().open('room');
    useGame.getState().receive({ type: 'removed' });
    expect(useGame.getState()).toMatchObject({ phase: 'refused', cancelReason: 'removed' });
  });

  it('ignores the removal and cancellation that follow the player leaving on purpose', () => {
    useGame.getState().open('room');
    useGame.getState().setLeaving(true);
    useGame.getState().receive({ type: 'removed' });
    useGame.getState().receive({ type: 'cancelled', reason: 'host_left' });
    useGame.getState().end('refused');
    expect(useGame.getState()).toMatchObject({ phase: 'connecting', connected: false });
  });

  it('still shows a cancellation when the player was not leaving', () => {
    useGame.getState().open('room');
    useGame.getState().receive({ type: 'cancelled', reason: 'host_left' });
    expect(useGame.getState()).toMatchObject({ phase: 'cancelled', cancelReason: 'host_left' });
  });

  it('forgets leaving when a room opens or the game resets', () => {
    useGame.getState().setLeaving(true);
    useGame.getState().open('room');
    expect(useGame.getState().leaving).toBe(false);
    useGame.getState().setLeaving(true);
    useGame.getState().reset();
    expect(useGame.getState().leaving).toBe(false);
  });
});
