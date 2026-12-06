import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { api } from '../../api';
import { isFinal, newKey } from '../../api/client';
import { useErrorText } from '../../api/useErrorText';
import { buttonClass } from '../../components/buttonClass';
import type { Member, Room } from '../../data/types';
import { useFormat } from '../../i18n/format';
import { formatInvite, inviteLink } from '../../lib/invite';
import { useTimeLeft } from '../../lib/useTimeLeft';

const REFRESH_MS = 3000;

function ShareInvite({ code }: { code: string }) {
  const { t } = useFormat();
  const [status, setStatus] = useState<'copied' | 'copyFailed' | null>(null);
  const link = inviteLink(code);

  const share = async () => {
    setStatus(null);
    if (navigator.share) {
      try {
        await navigator.share({ title: t('app.name'), url: link });
      } catch {
        void 0;
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setStatus('copied');
    } catch {
      setStatus('copyFailed');
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-control bg-tint p-4">
      <h2 className="text-strong font-bold">{t('waiting.invite')}</h2>
      <p lang="en" className="text-heading font-bold tracking-wider select-all">
        {formatInvite(code)}
      </p>
      <p lang="en" className="text-caption break-all text-muted select-all">
        {link}
      </p>
      <button type="button" className={buttonClass('second')} onClick={() => void share()}>
        {t('waiting.share')}
      </button>
      <p role="status" className="text-caption font-bold text-primary">
        {status ? t(`waiting.${status}`) : ''}
      </p>
    </div>
  );
}

function MemberRow({
  roomId,
  member,
  canRemove,
}: {
  roomId: string;
  member: Member;
  canRemove: boolean;
}) {
  const { t } = useFormat();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const key = useRef(newKey());
  const remove = useMutation({
    mutationFn: () => api.removeMember(roomId, member.entryId, key.current),
    onError: (error) => {
      if (isFinal(error)) {
        key.current = newKey();
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['members', roomId] }),
  });
  const tags = [
    member.isHost ? t('waiting.host') : null,
    member.isYou ? t('waiting.you') : null,
  ].filter(Boolean);

  return (
    <li className="flex min-h-12 flex-wrap items-center gap-x-3 border-b-2 border-tint py-1">
      <span className="min-w-0 flex-1 truncate font-bold">{member.name}</span>
      {tags.length > 0 ? <span className="text-caption text-muted">{tags.join(' · ')}</span> : null}
      {canRemove ? (
        <button
          type="button"
          aria-label={t('waiting.removeName', { name: member.name })}
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
          className="press min-h-11 rounded-chip border-2 border-error px-3 font-bold text-error disabled:border-disabled disabled:text-muted"
        >
          {remove.isPending ? t('waiting.removing') : t('waiting.remove')}
        </button>
      ) : null}
      {remove.isError ? (
        <p role="alert" className="w-full text-caption font-bold text-error">
          {errorText(remove.error)}
        </p>
      ) : null}
    </li>
  );
}

export function InvitePanel({ room, joined }: { room: Room; joined: number }) {
  const { t } = useFormat();
  const timeLeft = useTimeLeft(room.expiresAt);
  const full = joined >= room.size;
  const members = useQuery({
    queryKey: ['members', room.id, joined],
    queryFn: () => api.listMembers(room.id),
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
    enabled: !full,
  });

  return (
    <>
      {room.inviteCode && !full ? <ShareInvite code={room.inviteCode} /> : null}
      {timeLeft !== null && !full ? (
        <p className="font-bold">{t('waiting.closes', { time: timeLeft })}</p>
      ) : null}
      <section className="flex flex-col">
        <h2 className="text-strong font-bold">{t('waiting.players')}</h2>
        {members.isError ? (
          <p role="alert" className="text-caption font-bold text-error">
            {t('waiting.membersError')}
          </p>
        ) : null}
        <ul className="flex flex-col">
          {members.data?.map((member) => (
            <MemberRow
              key={member.entryId}
              roomId={room.id}
              member={member}
              canRemove={room.isHost && !member.isHost && !full}
            />
          ))}
        </ul>
      </section>
    </>
  );
}
