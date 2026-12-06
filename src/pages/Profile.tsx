import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { useErrorText } from '../api/useErrorText';
import { useMe } from '../api/useMe';
import { ME_KEY } from '../app/queryClient';
import { buttonClass } from '../components/buttonClass';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { PageHeader } from '../components/PageHeader';
import { Loading, Problem } from '../components/States';
import { useGame } from '../game/store';
import { useFormat } from '../i18n/format';

export default function Profile() {
  const { t } = useFormat();
  const errorText = useErrorText();
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: async () => {
      useGame.getState().reset();
      await navigate('/login', { replace: true });
      queryClient.clear();
      queryClient.setQueryData(ME_KEY, null);
    },
  });

  if (me.isError) {
    return (
      <Problem icon="warning" title={t('profile.errorTitle')} text={errorText(me.error)}>
        <button type="button" className={buttonClass()} onClick={() => void me.refetch()}>
          {t('common.retry')}
        </button>
      </Problem>
    );
  }
  if (!me.data) {
    return <Loading rows={3} />;
  }

  const rows = [
    [t('profile.phone'), me.data.phone],
    [t('profile.email'), me.data.email ?? t('profile.noEmail')],
  ];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageHeader over={t('profile.title')} title={me.data.name} />
      <dl className="flex flex-col gap-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 rounded-control bg-tint p-4">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 font-bold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <h2 className="font-bold">{t('auth.language')}</h2>
      <LanguageSwitch />
      {logout.isError ? (
        <p role="alert" className="font-bold text-error">
          {errorText(logout.error)}
        </p>
      ) : null}
      <button
        type="button"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
        className="press mt-4 flex min-h-14 items-center justify-center rounded-control border-2 border-error text-answer font-bold text-error"
      >
        {logout.isPending ? t('profile.loggingOut') : t('profile.logout')}
      </button>
    </div>
  );
}
