import { useEffect, useState } from 'react';
import { useFormat } from '../i18n/format';

export function useTimeLeft(endsAt: number | null) {
  const { number } = useFormat();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (endsAt === null) {
    return null;
  }
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return `${number(Math.floor(seconds / 60))}:${number(seconds % 60, { minimumIntegerDigits: 2 })}`;
}
