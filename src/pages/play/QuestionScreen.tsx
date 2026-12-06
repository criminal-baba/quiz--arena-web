import type { Pick } from '../../game/engine';
import { useGame } from '../../game/store';
import { QUESTION_COUNT } from '../../game/rules';
import { useFormat } from '../../i18n/format';
import { useOnline } from '../../lib/useOnline';
import { QuestionTrack, SecondsBlocks, SecondsLeft } from './Timer';

const looks = {
  ready: {
    button: 'border-transparent bg-soft bg-origin-border text-ink',
    key: 'bg-white text-primary',
  },
  selected: {
    button: 'scale-[0.98] border-primary bg-white text-ink',
    key: 'bg-primary text-white',
  },
  received: {
    button: 'border-transparent bg-strong bg-origin-border text-white',
    key: 'bg-white text-primary',
  },
  paused: {
    button: 'border-dashed border-disabled bg-tint text-muted',
    key: 'bg-white text-muted',
  },
};

function lookFor(index: number, pick: Pick | null, open: boolean): keyof typeof looks {
  if (pick?.choice === index && pick.status !== 'rejected') {
    return pick.status === 'received' ? 'received' : 'selected';
  }
  return open ? 'ready' : 'paused';
}

function statusKey(pick: Pick | null, timeUp: boolean) {
  if (!pick) {
    return timeUp ? 'game.timeUp' : 'game.tap';
  }
  if (pick.status === 'rejected') {
    return 'game.rejected';
  }
  return pick.status === 'received' ? 'game.received' : 'game.sending';
}

export function QuestionScreen() {
  const { t, number, language, optionKey } = useFormat();
  const question = useGame((state) => state.question);
  const pick = useGame((state) => state.pick);
  const answered = useGame((state) => state.answered);
  const endsAt = useGame((state) => state.questionEndsAt);
  const timeUp = useGame((state) => state.now >= state.questionEndsAt);
  const connected = useGame((state) => state.connected);
  const browserOnline = useOnline();
  const online = browserOnline && connected;

  if (!question) {
    return null;
  }

  const index = question.number - 1;
  const done = pick !== null || answered.includes(question.number);
  const status = t(statusKey(pick, timeUp));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[960px] flex-col gap-3.5 px-5 py-5 short:gap-2 short:py-2">
      <div className="flex justify-between gap-3 text-strong font-bold">
        <span>
          {t('game.question', { number: number(index + 1), total: number(QUESTION_COUNT) })}
        </span>
        <SecondsLeft />
      </div>
      <QuestionTrack current={index} answered={answered} />
      <SecondsBlocks key={`${index}-${Math.round(endsAt / 1000)}`} endsAt={endsAt} />
      <h1 className="flex min-h-[clamp(6rem,20dvh,12rem)] items-center justify-center text-center text-title font-bold lg:text-question-wide short:min-h-20 short:text-heading">
        {question.text[language]}
      </h1>
      <div className="grid gap-3 lg:grid-cols-2 lg:gap-4.5 short:gap-2">
        {question.options[language].map((option, choice) => {
          const look = looks[lookFor(choice, pick, online && !done && !timeUp)];
          return (
            <button
              key={`${index}-${choice}`}
              type="button"
              aria-pressed={pick?.choice === choice}
              disabled={!online || done || timeUp}
              onClick={() => useGame.getState().choose(choice, online)}
              className={`press flex min-h-18 items-center gap-3.5 rounded-control border-[3px] px-3.5 text-left text-answer font-bold disabled:cursor-default lg:min-h-23 lg:text-answer-wide short:min-h-15 ${look.button}`}
            >
              <span
                aria-hidden="true"
                className={`flex size-10 shrink-0 items-center justify-center rounded-chip ${look.key}`}
              >
                {optionKey(choice)}
              </span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
      <div
        role="status"
        className="mt-auto flex min-h-28 flex-col justify-end text-center short:min-h-20"
      >
        {online ? (
          <p className="font-bold text-primary">{status}</p>
        ) : (
          <div className="rounded-panel border-2 border-warning-edge bg-warning p-3 text-warning-ink">
            <p className="text-strong font-bold">{t('game.reconnecting')}</p>
            <p className="text-caption">{t('game.reconnectText')}</p>
          </div>
        )}
      </div>
    </main>
  );
}
