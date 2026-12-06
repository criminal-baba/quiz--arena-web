import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../api';
import { ApiError, isFinal, newKey } from '../../api/client';
import { useErrorText } from '../../api/useErrorText';
import { useNotices } from '../../api/useNotices';
import { buttonClass } from '../../components/buttonClass';
import { FairnessCode } from '../../components/FairnessCode';
import { Ticket } from '../../components/Ticket';
import type { Room } from '../../data/types';
import { useFormat } from '../../i18n/format';
import { rememberCode } from '../../lib/fairness';

export function RoomDetails({ room }: { room: Room }) {
  const { t, number } = useFormat();
  const errorText = useErrorText();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const wallet = useQuery({ queryKey: ['wallet'], queryFn: api.getWallet });
  const rooms = useQuery({ queryKey: ['rooms'], queryFn: api.listRooms });
  const key = useRef(newKey());
  const paused = useNotices().data?.paused ?? false;

  useEffect(() => {
    void import('../play/Play');
  }, []);

  const enter = async () => {
    await navigate(`/play/${room.id}`);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['wallet'] }),
      queryClient.invalidateQueries({ queryKey: ['rooms'] }),
    ]);
  };

  const join = useMutation({
    mutationFn: () => {
      if (room.fairnessCode) {
        rememberCode(room.id, room.fairnessCode);
      }
      return api.joinRoom(room.id, key.current);
    },
    onSuccess: enter,
    onError: async (error) => {
      if (isFinal(error)) {
        key.current = newKey();
      }
      if (error instanceof ApiError && error.code === 'already_joined') {
        await enter();
        return;
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['rooms'] }),
        queryClient.invalidateQueries({ queryKey: ['notices'] }),
      ]);
    },
  });

  const short = !room.mine && wallet.data ? wallet.data.balance < room.entryFee : false;
  const busy = rooms.data?.some((other) => other.mine && other.id !== room.id) ?? false;
  const facts = [
    [t('room.questions'), number(15)],
    [t('room.time'), t('room.timeValue')],
    [t('room.winners'), t('room.winnersValue', { value: number(room.winners) })],
    [t('room.points'), t('room.pointsValue')],
    [t('room.ranking'), t('room.rankingValue')],
  ];

  return (
    <div className="flex flex-col gap-4">
      <Link to="/rooms" className="flex min-h-11 items-center font-bold text-primary lg:hidden">
        ← {t('common.back')}
      </Link>
      <h2 className="text-title font-bold">{t('room.title')}</h2>
      <Ticket
        stub={
          <p className="flex justify-between gap-3 text-strong font-bold">
            <span>{t('room.entry')}</span>
            <span>{t('common.freeCoins', { value: number(room.entryFee) })}</span>
          </p>
        }
      >
        <p>{t('room.heading', { value: number(room.size) })}</p>
        <p className="text-big font-bold">
          {number(room.joined)}
          <span className="text-heading"> {t('room.ofJoined', { value: number(room.size) })}</span>
        </p>
      </Ticket>
      <dl className="flex flex-col">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-b-2 border-tint py-2">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-muted">{t('room.winRule')}</p>
      <p className="text-muted">{t(room.isPrivate ? 'custom.note' : 'room.note')}</p>
      {room.fairnessCode ? <FairnessCode code={room.fairnessCode} /> : null}
      {short ? <p className="font-bold text-error">{t('room.noCoins')}</p> : null}
      {busy ? <p className="font-bold text-error">{t('room.busy')}</p> : null}
      {join.isError && !busy ? (
        <p role="alert" className="font-bold text-error">
          {errorText(join.error)}
        </p>
      ) : null}
      {room.mine ? (
        <Link to={`/play/${room.id}`} className={buttonClass()}>
          {t('room.return')}
        </Link>
      ) : (
        <button
          type="button"
          className={buttonClass()}
          disabled={join.isPending || short || busy || paused}
          onClick={() => join.mutate()}
        >
          {join.isPending ? t('room.joining') : t('room.join', { value: number(room.entryFee) })}
        </button>
      )}
    </div>
  );
}
