import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { buttonClass } from '../components/buttonClass';
import { PageHeader } from '../components/PageHeader';
import { Loading, Problem } from '../components/States';
import { useFormat } from '../i18n/format';

export default function Coins() {
  const { t, number, date } = useFormat();
  const wallet = useQuery({ queryKey: ['wallet'], queryFn: api.getWallet });

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3">
      <PageHeader
        over={t('coins.over')}
        title={
          wallet.data ? t('common.coins', { value: number(wallet.data.balance) }) : t('coins.title')
        }
      />
      {wallet.isPending ? <Loading rows={3} /> : null}
      {wallet.isError ? (
        <Problem icon="warning" title={t('coins.errorTitle')} text={t('lobby.errorText')}>
          <button type="button" className={buttonClass()} onClick={() => void wallet.refetch()}>
            {t('common.retry')}
          </button>
        </Problem>
      ) : null}
      <ul className="flex flex-col gap-3">
        {wallet.data?.entries.map((entry) => (
          <li
            key={entry.id}
            className="flex min-h-18 items-center justify-between gap-3 rounded-control bg-tint px-4 py-3"
          >
            <span className="flex flex-col">
              <span className="text-strong font-bold">
                {t(`coins.${entry.kind}`, { value: number(entry.roomSize ?? 0) })}
              </span>
              <span className="text-caption text-muted">{date(entry.at)}</span>
            </span>
            <span className="text-answer font-bold">
              {number(entry.amount, { signDisplay: 'always' })}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-muted">{t('coins.note')}</p>
    </div>
  );
}
