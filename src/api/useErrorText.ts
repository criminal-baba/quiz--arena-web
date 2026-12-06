import { useTranslation } from 'react-i18next';
import { ApiError } from './client';

export function useErrorText() {
  const { t } = useTranslation();
  return (error: unknown) => {
    const code = error instanceof ApiError ? error.code : 'generic';
    return t([`server.${code}`, 'server.generic']);
  };
}
