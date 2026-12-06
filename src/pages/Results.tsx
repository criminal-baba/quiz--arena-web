import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { api } from '../api';
import { buttonClass } from '../components/buttonClass';
import { Loading, Problem } from '../components/States';
import { Ticket } from '../components/Ticket';
import type { GameResult, Standing } from '../data/types';
import { useFormat } from '../i18n/format';
import { DrawCheck } from './DrawCheck';

const SHOWN = 8;

function badgeKey(result: GameResult) {
  if (result.isWinner) {
    return 'results.winner';
  }
  if (!result.hasWinner) {
    return 'results.noWinner';
  }
  return result.correct === 0 ? 'results.needCorrect' : 'results.outside';
}

function Row({ item }: { item: Standing }) {
  const { t, number, exactSeconds } = useFormat();
  const detail =
    item.wrong === null || item.empty === null
      ? t('common.of', { part: number(item.correct), total: number(15) })
      : t('results.detail', {
          correct: number(item.correct),
          wrong: number(item.wrong),
          empty: number(item.empty),
        });
  return (
    <li
      value={item.place}
      className={`flex min-h-14 items-center gap-3 rounded-chip px-2.5 py-1 ${item.isPlayer ? 'bg-tint' : ''}`}
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-chip font-bold ${
          item.isWinner ? 'bg-gold' : 'bg-tint-strong'
        }`}
      >
        {number(item.place)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-bold">{item.isPlayer ? t('results.you') : item.name}</span>
        <span className="text-caption text-muted">{detail}</span>
        {item.byDraw ? (
          <span className="text-caption font-bold text-primary">{t('results.byDraw')}</span>
        ) : null}
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="font-bold">
          {t('results.pointsShort', { value: number(item.points) })}
        </span>
        <span className="text-caption">{exactSeconds(item.timeMs)}</span>
      </span>
    </li>
  );
}

export default function Results() {
  const { t, number, exactSeconds } = useFormat();
  const { gameId = '' } = useParams();
  const result = useQuery({
    queryKey: ['result', gameId],
    queryFn: () => api.getResult(gameId),
  });

  if (result.isPending) {
    return <Loading />;
  }
  if (result.isError) {
    return (
      <Problem icon="warning" title={t('results.missingTitle')} text={t('results.missingText')}>
        <Link to="/rooms" className={buttonClass()}>
          {t('common.back')}
        </Link>
      </Problem>
    );
  }

  const { data } = result;
  const shown = data.standings.filter(
    (item) => item.place <= SHOWN || item.isPlayer || item.isWinner,
  );
  const stats: [string, string][] = [
    [t('results.points'), number(data.points)],
    [t('results.correct'), t('common.of', { part: number(data.correct), total: number(15) })],
    ...(data.wrong === null || data.empty === null
      ? []
      : ([
          [t('results.wrong'), number(data.wrong)],
          [t('results.empty'), number(data.empty)],
        ] as [string, string][])),
    [t('results.time'), exactSeconds(data.timeMs)],
  ];

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-start lg:gap-10">
      <div className="flex flex-col gap-3">
        <h1 className="text-title font-bold">{t('results.title')}</h1>
        <Ticket
          large
          stub={
            <dl className="flex flex-wrap justify-center gap-y-2 text-center">
              {stats.map(([label, value]) => (
                <div key={label} className="flex min-w-1/3 flex-1 flex-col-reverse">
                  <dt className="text-caption">{label}</dt>
                  <dd className="text-strong font-bold whitespace-nowrap">{value}</dd>
                </div>
              ))}
            </dl>
          }
        >
          <div className="flex flex-col items-center text-center">
            <p className="rounded-label bg-gold px-3.5 py-0.5 font-bold text-ink">
              {t(badgeKey(data), { value: number(data.winners) })}
            </p>
            <p className="mt-2">{t('results.place')}</p>
            <p className="text-big font-bold">{number(data.place)}</p>
            <p>{t('results.ofPlayers', { value: number(data.roomSize) })}</p>
          </div>
        </Ticket>
        <Link to={`/results/${data.id}/review`} className={buttonClass()}>
          {t('results.review')}
        </Link>
        <DrawCheck result={data} />
        <Link to="/rooms" className={buttonClass('text')}>
          {t('common.back')}
        </Link>
      </div>
      <section className="flex flex-col gap-1">
        <h2 className="text-heading font-bold">{t('results.ranking')}</h2>
        <ol className="flex flex-col gap-1">
          {shown.map((item) => (
            <Row key={item.place} item={item} />
          ))}
        </ol>
      </section>
    </div>
  );
}
