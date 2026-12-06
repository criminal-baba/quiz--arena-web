import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { api } from '../api';
import { buttonClass } from '../components/buttonClass';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Loading, Problem } from '../components/States';
import { useFormat } from '../i18n/format';

export default function Review() {
  const { t, number, seconds, language } = useFormat();
  const { gameId = '' } = useParams();
  const review = useQuery({
    queryKey: ['review', gameId],
    queryFn: () => api.getReview(gameId),
  });

  if (review.isPending) {
    return <Loading />;
  }
  if (review.isError) {
    return (
      <Problem icon="warning" title={t('results.missingTitle')} text={t('results.missingText')}>
        <Link to="/rooms" className={buttonClass()}>
          {t('common.back')}
        </Link>
      </Problem>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3">
      <PageHeader over={t('review.over')} title={t('review.title')} />
      <ol className="flex flex-col gap-3">
        {review.data.map(({ question, answer, correctChoice, points }) => {
          const options = question.options[language];
          const right = answer.choice === correctChoice;
          const earned = number(points, { signDisplay: 'exceptZero' });
          const outcome = answer.choice === null ? 'review.skipped' : 'review.wrong';
          return (
            <li key={question.number} className="flex flex-col gap-1 rounded-control bg-tint p-4">
              <span className="text-caption font-bold">
                {t('review.question', { value: number(question.number) })}
              </span>
              <h2 className="text-strong font-bold">{question.text[language]}</h2>
              <p
                className={`flex items-center gap-2 font-bold ${right ? 'text-success' : 'text-error'}`}
              >
                <Icon name={right ? 'tick' : 'cross'} size={18} />
                {answer.choice === null
                  ? t('review.noAnswer')
                  : t('review.yours', {
                      answer: options[answer.choice],
                      time: seconds(answer.timeMs),
                    })}
              </p>
              <p>
                {right
                  ? t('review.right', { points: earned })
                  : t(outcome, { points: earned, answer: options[correctChoice] })}
              </p>
            </li>
          );
        })}
      </ol>
      <Link to={`/results/${gameId}`} className={buttonClass()}>
        {t('review.back')}
      </Link>
    </div>
  );
}
