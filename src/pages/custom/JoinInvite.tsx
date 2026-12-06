import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api';
import { ApiError, isFinal, newKey } from '../../api/client';
import { useErrorText } from '../../api/useErrorText';
import { useNotices } from '../../api/useNotices';
import { buttonClass } from '../../components/buttonClass';
import { FairnessCode } from '../../components/FairnessCode';
import { Loading, Problem } from '../../components/States';
import { Ticket } from '../../components/Ticket';
import type { Invite } from '../../data/types';
import { useFormat } from '../../i18n/format';
import { rememberCode } from '../../lib/fairness';
import { clearReturn, isInviteCode, normalizeInvite } from '../../lib/invite';
import { useTimeLeft } from '../../lib/useTimeLeft';

const REFRESH_MS = 3000;

function Unavailable({ text }: { text: string }) {
  const { t } = useFormat();
  return (
    <Problem icon="warning" heading="h1" title={t('invite.errorTitle')} text={text}>
      <Link to="/rooms" className={buttonClass()}>
        {t('common.back')}
      </Link>
    </Problem>
  );
}

function InviteTicket({ code, invite }: { code: string; invite: Invite }) {
  const { t, number } = useFormat();
  const errorText = useErrorText();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const key = useRef(newKey());
  const paused = useNotices().data?.paused ?? false;
  const rooms = useQuery({ queryKey: ['rooms'], queryFn: api.listRooms });
  const wallet = useQuery({ queryKey: ['wallet'], queryFn: api.getWallet });
  const timeLeft = useTimeLeft(invite.expiresAt);
  const busy = rooms.data?.some((room) => room.mine && room.id !== invite.roomId) ?? false;
  const short = !invite.joined && wallet.data ? wallet.data.balance < invite.entryFee : false;

  useEffect(() => {
    void import('../play/Play');
  }, []);

  const enter = async () => {
    await navigate(`/play/${invite.roomId}`);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['wallet'] }),
      queryClient.invalidateQueries({ queryKey: ['rooms'] }),
    ]);
  };

  const join = useMutation({
    mutationFn: () => {
      if (invite.fairnessCode) {
        rememberCode(invite.roomId, invite.fairnessCode);
      }
      return api.joinInvite(code, key.current);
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
      await queryClient.invalidateQueries({ queryKey: ['notices'] });
    },
  });

  const facts = [
    [t('invite.host'), invite.hostName],
    [t('room.winners'), t('room.winnersValue', { value: number(invite.winners) })],
    [t('room.points'), t('room.pointsValue')],
    ...(timeLeft === null || invite.joined ? [] : [[t('invite.timeLeft'), timeLeft]]),
  ];

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <h1 className="text-title font-bold">{t('invite.title')}</h1>
      <Ticket
        stub={
          <p className="flex justify-between gap-3 text-strong font-bold">
            <span>{t('room.entry')}</span>
            <span>{t('common.freeCoins', { value: number(invite.entryFee) })}</span>
          </p>
        }
      >
        <p>{t('room.heading', { value: number(invite.size) })}</p>
        <p className="text-big font-bold">
          {number(invite.seatsTaken)}
          <span className="text-heading">
            {' '}
            {t('room.ofJoined', { value: number(invite.size) })}
          </span>
        </p>
      </Ticket>
      <dl className="flex flex-col">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-b-2 border-tint py-2">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 text-right font-bold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-muted">{t('room.winRule')}</p>
      <p className="text-muted">{t('custom.note')}</p>
      {invite.fairnessCode ? <FairnessCode code={invite.fairnessCode} /> : null}
      {short ? <p className="font-bold text-error">{t('room.noCoins')}</p> : null}
      {busy ? <p className="font-bold text-error">{t('room.busy')}</p> : null}
      {join.isError && !busy ? (
        <p role="alert" className="font-bold text-error">
          {errorText(join.error)}
        </p>
      ) : null}
      {invite.joined ? (
        <Link to={`/play/${invite.roomId}`} className={buttonClass()}>
          {t('room.return')}
        </Link>
      ) : (
        <button
          type="button"
          className={buttonClass()}
          disabled={join.isPending || busy || short || paused}
          onClick={() => join.mutate()}
        >
          {join.isPending ? t('room.joining') : t('room.join', { value: number(invite.entryFee) })}
        </button>
      )}
    </div>
  );
}

export default function JoinInvite() {
  const { t } = useFormat();
  const errorText = useErrorText();
  const code = normalizeInvite(useParams().code ?? '');
  const valid = isInviteCode(code);
  const preview = useQuery({
    queryKey: ['invite', code],
    queryFn: () => api.previewInvite(code),
    enabled: valid,
    refetchOnWindowFocus: false,
    refetchInterval: (query) => (query.state.error ? false : REFRESH_MS),
  });

  const signedOut = preview.error instanceof ApiError && preview.error.status === 401;
  const reached = Boolean(preview.data) || (preview.isError && !signedOut);

  useEffect(() => {
    if (reached) {
      clearReturn();
    }
  }, [reached]);

  if (!valid) {
    return <Unavailable text={t('server.invite_not_found')} />;
  }
  if (preview.isError) {
    return <Unavailable text={errorText(preview.error)} />;
  }
  if (!preview.data) {
    return <Loading />;
  }
  return <InviteTicket code={code} invite={preview.data} />;
}
