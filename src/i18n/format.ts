import { useTranslation } from 'react-i18next';
import type { Language } from '.';

export function useFormat() {
  const { t, i18n } = useTranslation();
  const language: Language = i18n.language === 'bn' ? 'bn' : 'en';
  const locale = language === 'bn' ? 'bn-BD' : 'en-US';
  const number = (value: number, options?: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, options).format(value);
  const seconds = (milliseconds: number) =>
    t('common.seconds', {
      value: number(milliseconds / 1000, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    });
  const exactSeconds = (milliseconds: number) =>
    t('common.seconds', {
      value: number(milliseconds / 1000, { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    });
  const date = (time: number) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(time);
  const optionKey = (index: number) => (language === 'bn' ? 'কখগঘ' : 'ABCD').charAt(index);
  return { t, language, number, seconds, exactSeconds, date, optionKey };
}
