import { useState } from 'react';
import { useGame } from '../../game/store';
import { QUESTION_COUNT, QUESTION_MS } from '../../game/rules';
import { useFormat } from '../../i18n/format';

const BLOCKS = QUESTION_MS / 1000;

export function SecondsLeft() {
  const { t, number } = useFormat();
  const seconds = useGame((state) =>
    Math.max(0, Math.ceil((state.questionEndsAt - state.now) / 1000)),
  );
  return <span className="text-primary">{t('game.left', { value: number(seconds) })}</span>;
}

export function SecondsBlocks({ endsAt }: { endsAt: number }) {
  const { t } = useFormat();
  const [elapsed] = useState(() => Math.max(0, QUESTION_MS - (endsAt - Date.now())));
  return (
    <div role="img" aria-label={t('game.timeLeft')} className="grid grid-cols-5 gap-2">
      {Array.from({ length: BLOCKS }, (_, index) => (
        <span key={index} className="h-6.5 overflow-hidden rounded-blocks bg-tint-strong">
          <span
            className="drain block h-full bg-primary"
            style={{ animationDelay: `${(BLOCKS - 1 - index) * 1000 - elapsed}ms` }}
          />
        </span>
      ))}
    </div>
  );
}

function stepClass(index: number, current: number, answered: number[]) {
  if (index === current) {
    return 'bg-gold';
  }
  if (answered.includes(index + 1)) {
    return 'bg-primary';
  }
  return index < current ? 'border-2 border-muted' : 'bg-tint-strong';
}

export function QuestionTrack({ current, answered }: { current: number; answered: number[] }) {
  const { t } = useFormat();
  return (
    <div role="img" aria-label={t('game.track')} className="grid grid-cols-15 gap-1">
      {Array.from({ length: QUESTION_COUNT }, (_, index) => (
        <span key={index} className={`h-2 rounded-track ${stepClass(index, current, answered)}`} />
      ))}
    </div>
  );
}
