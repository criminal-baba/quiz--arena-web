import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { api } from '../api';
import { useFormat } from '../i18n/format';
import { PauseBanner } from './PauseBanner';

const links = [
  { to: '/rooms', key: 'nav.rooms' },
  { to: '/history', key: 'nav.history' },
  { to: '/coins', key: 'nav.coins' },
  { to: '/profile', key: 'nav.profile' },
] as const;

export function AppLayout() {
  const { t, number } = useFormat();
  const { pathname } = useLocation();
  const wallet = useQuery({ queryKey: ['wallet'], queryFn: api.getWallet });
  const rooms = useQuery({ queryKey: ['rooms'], queryFn: api.listRooms });
  const mine = rooms.data?.find((room) => room.mine);

  return (
    <div className="min-h-dvh pb-24 lg:pb-0">
      <header className="flex min-h-16 items-center gap-7 border-b-2 border-tint px-5 lg:min-h-19 lg:px-12">
        <Link
          to="/rooms"
          className="mr-auto flex min-h-11 items-center text-heading font-bold text-primary"
        >
          {t('app.name')}
        </Link>
        <nav
          aria-label={t('nav.main')}
          className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 gap-1 border-t-2 border-tint bg-white px-2 pt-1.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:static lg:flex lg:gap-3 lg:border-0 lg:p-0"
        >
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive: current }) =>
                `press flex min-h-12 items-center justify-center rounded-chip px-1 text-center font-bold lg:min-h-11 lg:px-4 ${
                  current ? 'bg-strong text-white' : 'text-muted hover:text-primary'
                }`
              }
            >
              {t(link.key)}
            </NavLink>
          ))}
        </nav>
        <Link
          to="/coins"
          className="flex min-h-11 items-center rounded-chip bg-gold px-3 font-bold text-ink"
        >
          {wallet.data ? t('common.coins', { value: number(wallet.data.balance) }) : '…'}
        </Link>
      </header>
      {mine ? (
        <Link
          to={`/play/${mine.id}`}
          className="block bg-gold px-5 py-3 text-center font-bold text-ink"
        >
          {t('game.return')}
        </Link>
      ) : null}
      <main className="mx-auto w-full max-w-[1200px] px-5 py-4 lg:px-12 lg:py-7">
        <PauseBanner />
        <div key={pathname.split('/')[1]} className="animate-enter">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
