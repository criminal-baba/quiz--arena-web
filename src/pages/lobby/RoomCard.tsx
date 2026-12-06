import { Link } from 'react-router';
import { Notch } from '../../components/Ticket';
import type { Room } from '../../data/types';
import { useFormat } from '../../i18n/format';

export function RoomCard({ room, selected }: { room: Room; selected: boolean }) {
  const { t, number } = useFormat();
  return (
    <Link
      to={`/rooms/${room.id}`}
      aria-current={selected ? 'true' : undefined}
      className={`press relative flex min-h-27 rounded-control border-[3px] bg-soft bg-origin-border ${
        selected ? 'border-primary' : 'border-transparent'
      }`}
    >
      <span className="flex flex-1 flex-col justify-center px-4 py-3 sm:flex-row sm:items-center sm:justify-start sm:gap-6">
        <span className="text-heading font-bold sm:w-48">
          {t('lobby.players', { value: number(room.size) })}
        </span>
        {room.isPrivate ? (
          <span className="text-caption font-bold text-primary">{t('custom.label')}</span>
        ) : null}
        <span className="sm:w-40">{t('lobby.joined', { value: number(room.joined) })}</span>
        <span className="text-caption text-muted">
          {t('lobby.top', { value: number(room.winners) })}
        </span>
      </span>
      <span className="flex w-24 flex-col items-center justify-center border-l-[3px] border-dashed border-perforation font-bold text-primary">
        <span className="text-title leading-none">{number(room.entryFee)}</span>
        <span className="text-caption">{t('lobby.coinsLabel')}</span>
      </span>
      <Notch className="-top-[13px] right-[85px]" />
      <Notch className="right-[85px] -bottom-[13px]" />
    </Link>
  );
}
