import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { buttonClass } from '../../components/buttonClass';
import { Loading, Problem } from '../../components/States';
import { useGame } from '../../game/store';
import { useFormat } from '../../i18n/format';
import { Countdown } from './Countdown';
import { QuestionScreen } from './QuestionScreen';
import { Waiting } from './Waiting';

const cancelReasons = [
  'not_filled',
  'game_interrupted',
  'game_not_started',
  'admin',
  'rules_changed',
  'host_left',
  'maintenance',
];

function Ended({ title, text }: { title: string; text: string }) {
  const { t } = useFormat();
  return (
    <main className="mx-auto w-full max-w-xl px-5 py-6">
      <Problem icon="warning" heading="h1" title={title} text={text}>
        <Link to="/rooms" className={buttonClass()}>
          {t('common.back')}
        </Link>
      </Problem>
    </main>
  );
}

function LiveGame({ roomId }: { roomId: string }) {
  const { t } = useFormat();
  const phase = useGame((state) => state.phase);
  const current = useGame((state) => state.roomId);
  const reason = useGame((state) => state.cancelReason);

  useEffect(() => {
    if (useGame.getState().roomId !== roomId) {
      useGame.getState().open(roomId);
    }
  }, [roomId]);

  if (current === roomId) {
    if (phase === 'waiting') {
      return <Waiting />;
    }
    if (phase === 'countdown') {
      return <Countdown />;
    }
    if (phase === 'question') {
      return <QuestionScreen />;
    }
    if (phase === 'cancelled') {
      const known = reason && cancelReasons.includes(reason) ? reason : 'other';
      return (
        <Ended
          title={t('cancelled.title')}
          text={`${t(`cancelled.${known}`)} ${t('cancelled.coins')}`}
        />
      );
    }
    if (phase === 'refused') {
      const removed = reason === 'removed';
      return (
        <Ended
          title={t(removed ? 'refused.removedTitle' : 'refused.title')}
          text={t(removed ? 'refused.removedText' : 'refused.text')}
        />
      );
    }
  }
  return (
    <main className="mx-auto w-full max-w-xl px-5 py-6">
      <p role="status" className="pb-2 text-center font-bold text-primary">
        {t('game.connecting')}
      </p>
      <Loading />
    </main>
  );
}

export default function Play() {
  const { roomId } = useParams();
  return roomId ? <LiveGame key={roomId} roomId={roomId} /> : <Navigate to="/rooms" replace />;
}
