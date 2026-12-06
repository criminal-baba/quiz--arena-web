import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { setCsrfToken } from '../api/client';
import { ME_KEY } from '../app/queryClient';
import { connectToGame } from '../game/socket';
import { useGame } from '../game/store';
import { rememberCode } from '../lib/fairness';

const TICK_MS = 100;
const RECORD_KEYS = ['rooms', 'wallet', 'history'];

export function GameRunner() {
  const roomId = useGame((state) => state.roomId);
  const phase = useGame((state) => state.phase);
  const fairnessCode = useGame((state) => state.fairnessCode);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!roomId) {
      return;
    }
    const link = connectToGame(roomId, {
      message: (message) => useGame.getState().receive(message),
      disconnected: () => useGame.getState().disconnected(),
      refused: () => useGame.getState().end('refused'),
      signedOut: () => useGame.getState().end('signedOut'),
    });
    useGame.getState().attach(link.answer);
    return () => {
      link.close();
      useGame.getState().attach(null);
    };
  }, [roomId]);

  useEffect(() => {
    if (roomId && fairnessCode) {
      rememberCode(roomId, fairnessCode);
    }
  }, [roomId, fairnessCode]);

  const timed = phase === 'countdown' || phase === 'question';
  useEffect(() => {
    if (!timed) {
      return;
    }
    const timer = window.setInterval(() => useGame.getState().tick(), TICK_MS);
    return () => window.clearInterval(timer);
  }, [timed]);

  useEffect(() => {
    if (phase === 'signedOut') {
      setCsrfToken(null);
      useGame.getState().reset();
      queryClient.setQueryData(ME_KEY, null);
      return;
    }
    if (phase !== 'finished' && phase !== 'cancelled' && phase !== 'refused') {
      return;
    }
    for (const key of RECORD_KEYS) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
    const finishedRoom = useGame.getState().roomId;
    if (phase === 'finished' && finishedRoom) {
      const showResult = async () => {
        await navigate(`/results/${finishedRoom}`, { replace: true });
        useGame.getState().reset();
      };
      void showResult();
    }
  }, [phase, navigate, queryClient]);

  useEffect(() => {
    const stale = phase === 'cancelled' || phase === 'refused';
    if (stale && !pathname.startsWith('/play')) {
      useGame.getState().reset();
    }
  }, [phase, pathname]);

  return null;
}
