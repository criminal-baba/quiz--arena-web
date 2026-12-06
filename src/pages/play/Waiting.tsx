import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../api';
import { isFinal, newKey } from '../../api/client';
import { useErrorText } from '../../api/useErrorText';
import { buttonClass } from '../../components/buttonClass';
import { FairnessCode } from '../../components/FairnessCode';
import { Icon } from '../../components/Icon';
import { Ticket } from '../../components/Ticket';
import { useGame } from '../../game/store';
import { InvitePanel } from './InvitePanel';
import { ENTRY_FEE } from '../../game/rules';
import { useFormat } from '../../i18n/format';
import { useOnline } from '../../lib/useOnline';

function useGameFonts() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const fonts = document.fonts;
    const wanted = fonts
      ? ['500', '700'].flatMap((weight) =>
          ['a', 'অ'].map((sample) => fonts.load(`${weight} 20px "Baloo Da 2"`, sample)),
        )
      : [];
    void Promise.allSettled(wanted).then((results) => {
      if (live) {
        setReady(results.every((result) => result.status === 'fulfilled'));
      }
    });
    return () => {
      live = false;
    };
  }, []);
  return ready;
}

export function Waiting() {
  const { t, number } = useFormat();
  const size = useGame((state) => state.roomSize);
  const joined = useGame((state) => state.joined);
  const roomId = useGame((state) => state.roomId) ?? '';
  const connected = useGame((state) => state.connected);
  const fairnessCode = useGame((state) => state.fairnessCode);
  const browserOnline = useOnline();
  const online = browserOnline && connected;
  const fontsReady = useGameFonts();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const errorText = useErrorText();
  const key = useRef(newKey());
  const rooms = useQuery({
    queryKey: ['rooms'],
    queryFn: api.listRooms,
    refetchOnMount: 'always',
  });
  const room = rooms.data?.find((item) => item.id === roomId);
  const entryFee = room?.entryFee ?? ENTRY_FEE;
  const privateRoom = room?.isPrivate ? room : null;
  const full = joined >= size;

  const leave = useMutation({
    mutationFn: () => {
      useGame.getState().setLeaving(true);
      return api.leaveRoom(roomId, key.current);
    },
    onError: (error) => {
      useGame.getState().setLeaving(false);
      if (isFinal(error)) {
        key.current = newKey();
      }
    },
    onSuccess: async () => {
      await navigate(privateRoom ? '/rooms' : `/rooms/${roomId}`, { replace: true });
      useGame.getState().reset();
      await queryClient.invalidateQueries();
    },
  });

  const checks = [
    { done: true, label: t('waiting.screenReady') },
    { done: fontsReady, label: fontsReady ? t('waiting.fontsReady') : t('waiting.fontsLoading') },
    { done: online, label: online ? t('waiting.online') : t('waiting.offline') },
  ];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-5 py-6">
      <h1 className="text-title font-bold">{t('waiting.title')}</h1>
      <Ticket
        stub={
          <p className="flex justify-between gap-3 text-strong font-bold">
            <span>{t('waiting.ticket')}</span>
            <span>{t('waiting.needed', { value: number(size - joined) })}</span>
          </p>
        }
      >
        <p>{t('room.heading', { value: number(size) })}</p>
        <p className="text-big font-bold" aria-live="polite">
          {number(joined)}
          <span className="text-heading"> {t('room.ofJoined', { value: number(size) })}</span>
        </p>
        <div className="h-3 overflow-hidden rounded-track bg-primary-deep">
          <div
            className="h-full origin-left bg-gold transition-transform duration-200"
            style={{ transform: `scaleX(${joined / size})` }}
          />
        </div>
      </Ticket>
      <ul className="flex flex-col gap-2">
        {checks.map((check, index) => (
          <li key={index} className="flex items-center gap-3 border-b-2 border-tint py-2">
            <span className={check.done ? 'text-success' : 'text-muted'}>
              <Icon name={check.done ? 'tick' : 'warning'} />
            </span>
            {check.label}
          </li>
        ))}
      </ul>
      {privateRoom ? <InvitePanel room={privateRoom} joined={joined} /> : null}
      <p className="text-muted">
        {full ? t('waiting.starting') : t(privateRoom ? 'custom.note' : 'waiting.note')}
      </p>
      {fairnessCode ? <FairnessCode code={fairnessCode} /> : null}
      {leave.isError ? (
        <p role="alert" className="font-bold text-error">
          {errorText(leave.error)}
        </p>
      ) : null}
      <button
        type="button"
        className={`mt-auto ${buttonClass('second')}`}
        disabled={leave.isPending || full || !browserOnline}
        onClick={() => leave.mutate()}
      >
        {leave.isPending
          ? t('waiting.leaving')
          : privateRoom?.isHost
            ? t('waiting.closeRoom')
            : t('waiting.leave', { value: number(entryFee) })}
      </button>
    </main>
  );
}
