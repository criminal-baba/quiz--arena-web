import { buttonClass } from '../components/buttonClass';
import type { GameResult } from '../data/types';
import { useFormat } from '../i18n/format';
import { savedCode } from '../lib/fairness';

function saveFile(name: string, content: string) {
  const address = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = name;
  link.click();
  URL.revokeObjectURL(address);
}

function Value({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-caption font-bold">{label}</p>
      <p lang="en" className="text-caption break-all">
        {value}
      </p>
    </div>
  );
}

export function DrawCheck({ result }: { result: GameResult }) {
  const { t } = useFormat();
  const { proof } = result;
  if (!proof) {
    return null;
  }
  const saved = savedCode(result.id);
  const match = !saved ? 'notSaved' : saved === proof.code ? 'matches' : 'differs';
  const look = { matches: 'text-success', differs: 'text-error', notSaved: 'text-muted' }[match];

  return (
    <details className="rounded-control bg-tint p-4">
      <summary className="flex min-h-11 cursor-pointer items-center font-bold text-primary">
        {t('draw.title')}
      </summary>
      <div className="flex flex-col gap-3 pt-2">
        <p className="text-caption">{t('draw.explain')}</p>
        <Value label={t('fairness.label')} value={proof.code} />
        <p className={`text-caption font-bold ${look}`}>{t(`draw.${match}`)}</p>
        <Value label={t('draw.key')} value={proof.key} />
        {proof.myNumber ? (
          <>
            <Value label={t('draw.number')} value={proof.myNumber} />
            <p className="text-caption">{t('draw.numberNote')}</p>
          </>
        ) : null}
        <p className="text-caption text-muted">{t('draw.toolNote')}</p>
        <button
          type="button"
          className={buttonClass('second')}
          onClick={() => saveFile(`quiz-arena-draw-${result.id}.json`, proof.checkFile)}
        >
          {t('draw.save')}
        </button>
      </div>
    </details>
  );
}
