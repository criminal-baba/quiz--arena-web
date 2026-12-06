import { useFormat } from '../i18n/format';

export function FairnessCode({ code }: { code: string }) {
  const { t } = useFormat();
  return (
    <div className="rounded-control bg-tint p-3">
      <p className="text-caption font-bold">{t('fairness.label')}</p>
      <p lang="en" className="text-caption break-all text-ink">
        {code}
      </p>
      <p className="text-caption text-muted">{t('fairness.note')}</p>
    </div>
  );
}
