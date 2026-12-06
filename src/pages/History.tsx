import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api';
import { buttonClass } from '../components/buttonClass';
import { PageHeader } from '../components/PageHeader';
import { Loading, Problem } from '../components/States';
import type { HistoryEntry } from '../data/types';
import { useFormat } from '../i18n/format';

function Row({ entry }: { entry: HistoryEntry }) {
  const { t, number, date } = useFormat();
  const finished = entry.status === 'finished';
  const content = (
    <>
      <span className="flex flex-col">
        <span className="text-strong font-bold">
          {t('room.heading', { value: number(entry.roomSize) })}
        </span>
        <span className="text-caption text-muted">
          {date(entry.at)} ·{' '}
          {finished
            ? t('history.finished', { correct: number(entry.correct ?? 0) })
            : t('history.cancelled')}
        </span>
      </span>
      <span className="shrink-0 text-answer font-bold">
        {finished ? t('history.place', { value: number(entry.place ?? 0) }) : '—'}
      </span>
    </>
  );
  const look = 'flex min-h-18 items-center justify-between gap-3 rounded-control bg-tint px-4 py-3';
  return finished ? (
    <Link to={`/results/${entry.id}`} className={`press ${look}`}>
      {content}
    </Link>
  ) : (
    <div className={look}>{content}</div>
  );
}

export default function History() {
  const { t } = useFormat();
  const history = useQuery({ queryKey: ['history'], queryFn: api.listHistory });

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3">
      <PageHeader over={t('nav.history')} title={t('history.title')} />
      {history.isPending ? <Loading rows={3} /> : null}
      {history.isError ? (
        <Problem icon="warning" title={t('history.errorTitle')} text={t('lobby.errorText')}>
          <button type="button" className={buttonClass()} onClick={() => void history.refetch()}>
            {t('common.retry')}
          </button>
        </Problem>
      ) : null}
      {history.data?.length === 0 ? (
        <Problem icon="ticket" title={t('history.emptyTitle')} text={t('history.emptyText')}>
          <Link to="/rooms" className={buttonClass()}>
            {t('history.action')}
          </Link>
        </Problem>
      ) : null}
      {history.data?.map((entry) => (
        <Row key={entry.id} entry={entry} />
      ))}
    </div>
  );
}
