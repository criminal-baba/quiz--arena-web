import { useTranslation } from 'react-i18next';
import { LANGUAGES, setLanguage } from '../i18n';

const names = { en: 'English', bn: 'বাংলা' };

export function LanguageSwitch() {
  const { t, i18n } = useTranslation();
  return (
    <div role="group" aria-label={t('auth.language')} className="grid grid-cols-2 gap-2.5">
      {LANGUAGES.map((language) => {
        const selected = i18n.language === language;
        return (
          <button
            key={language}
            type="button"
            lang={language}
            aria-pressed={selected}
            onClick={() => setLanguage(language)}
            className={`press min-h-11 rounded-control border-2 px-4 font-bold ${
              selected ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink'
            }`}
          >
            {names[language]}
          </button>
        );
      })}
    </div>
  );
}
