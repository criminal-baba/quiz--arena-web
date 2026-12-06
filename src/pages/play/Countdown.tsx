import { useGame } from '../../game/store';
import { useFormat } from '../../i18n/format';

export function Countdown() {
  const { t, number } = useFormat();
  const seconds = useGame((state) =>
    Math.max(0, Math.ceil((state.countdownEndsAt - state.now) / 1000)),
  );
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-linear-160 from-primary-light to-primary-dark px-5 text-center text-white">
      <h1 className="text-heading font-bold">{t('countdown.title')}</h1>
      <p className="text-countdown font-bold text-gold" role="timer">
        {number(seconds)}
      </p>
      <p className="text-strong">{t('countdown.detail')}</p>
      <p>{t('countdown.closed')}</p>
    </main>
  );
}
