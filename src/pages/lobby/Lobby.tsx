import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { api } from '../../api';
import { useNotices } from '../../api/useNotices';
import { Announcements } from '../../components/Announcements';
import { buttonClass } from '../../components/buttonClass';
import { Loading, Problem } from '../../components/States';
import { useFormat } from '../../i18n/format';
import { RoomCard } from './RoomCard';
import { RoomDetails } from './RoomDetails';

const SEAT_REFRESH_MS = 3000;

export default function Lobby() {
  const { t } = useFormat();
  const { roomId } = useParams();
  const rooms = useQuery({
    queryKey: ['rooms'],
    queryFn: api.listRooms,
    refetchInterval: SEAT_REFRESH_MS,
  });

  const notices = useNotices();

  if (rooms.isPending || notices.isPending) {
    return <Loading rows={5} />;
  }
  if (!rooms.data) {
    return (
      <Problem icon="warning" title={t('lobby.errorTitle')} text={t('lobby.errorText')}>
        <button type="button" className={buttonClass()} onClick={() => void rooms.refetch()}>
          {t('common.retry')}
        </button>
      </Problem>
    );
  }
  if (rooms.data.length === 0) {
    return <Problem icon="ticket" title={t('lobby.emptyTitle')} text={t('lobby.emptyText')} />;
  }

  const selected = rooms.data.find((room) => room.id === roomId);

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
      <section className={`flex-col gap-3 ${roomId ? 'hidden lg:flex' : 'flex'}`}>
        <Announcements />
        <h1 className="text-title font-bold">{t('lobby.title')}</h1>
        <Link to="/custom" className={buttonClass('second')}>
          {t('lobby.friends')}
        </Link>
        {rooms.data.map((room) => (
          <RoomCard key={room.id} room={room} selected={room.id === roomId} />
        ))}
      </section>
      <section className={roomId ? '' : 'hidden lg:block'}>
        {selected ? <RoomDetails key={selected.id} room={selected} /> : null}
        {roomId && !selected ? (
          <Problem icon="warning" title={t('room.missingTitle')} text={t('room.missingText')} />
        ) : null}
        {!roomId ? (
          <Problem icon="ticket" title={t('lobby.title')} text={t('lobby.choose')} />
        ) : null}
      </section>
    </div>
  );
}
