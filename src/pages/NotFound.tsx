import { Link } from 'react-router';
import { buttonClass } from '../components/buttonClass';
import { Problem } from '../components/States';
import { useFormat } from '../i18n/format';

export function NotFound() {
  const { t } = useFormat();
  return (
    <main className="mx-auto max-w-md px-5">
      <Problem icon="warning" heading="h1" title={t('notFound.title')} text={t('notFound.text')}>
        <Link to="/rooms" className={buttonClass()}>
          {t('common.back')}
        </Link>
      </Problem>
    </main>
  );
}
