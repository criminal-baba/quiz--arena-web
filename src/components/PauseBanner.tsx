import { useNotices } from '../api/useNotices';
import { useFormat } from '../i18n/format';
import { Icon } from './Icon';

export function PauseBanner() {
  const { t, language } = useFormat();
  const notices = useNotices();
  if (!notices.data?.paused) {
    return null;
  }
  return (
    <div
      role="status"
      className="mb-4 flex items-start gap-3 rounded-panel border-2 border-warning-edge bg-warning p-3 text-warning-ink"
    >
      <Icon name="warning" size={24} />
      <div className="min-w-0 break-words">
        <p className="font-bold">{t('notices.pausedTitle')}</p>
        <p>{notices.data.message?.[language] || t('notices.pausedText')}</p>
      </div>
    </div>
  );
}
