import { useNotices } from '../api/useNotices';
import { useFormat } from '../i18n/format';
import { Ticket } from './Ticket';

export function Announcements() {
  const { t, language } = useFormat();
  const items = useNotices().data?.announcements ?? [];
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-label={t('notices.title')} className="mb-5 flex flex-col gap-3">
      {items.map((item) => (
        <Ticket
          key={item.id}
          stub={<p className="break-words whitespace-pre-line">{item.body[language]}</p>}
        >
          <h2 className="text-strong font-bold break-words">{item.title[language]}</h2>
        </Ticket>
      ))}
    </section>
  );
}
