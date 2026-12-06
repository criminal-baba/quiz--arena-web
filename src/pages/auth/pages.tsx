import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { api } from '../../api';
import { useErrorText } from '../../api/useErrorText';
import { ME_KEY } from '../../app/queryClient';
import { GuestLogin } from '../../guest/GuestLogin';
import { useFormat } from '../../i18n/format';
import { savedReturn } from '../../lib/invite';
import { AuthScreen, type FieldSpec } from './AuthScreen';
import type { FieldRule } from './rules';

const link = 'flex min-h-11 items-center font-bold text-primary hover:underline';

interface FlowState {
  registrationId?: string;
  resetId?: string;
  notice?: 'accountCreated' | 'passwordSaved';
}

function useFlowState(): FlowState {
  return (useLocation().state ?? {}) as FlowState;
}

function useFields() {
  const { t } = useFormat();
  const field = (
    rule: FieldRule,
    label: string,
    hint: string,
    input: FieldSpec['input'],
  ): FieldSpec => ({ rule, label, hint, input });

  return {
    displayName: field('displayName', t('auth.displayName'), t('auth.displayNameHint'), {
      autoComplete: 'nickname',
      maxLength: 50,
    }),
    phone: field('phone', t('auth.phone'), t('auth.phoneHint'), {
      type: 'tel',
      autoComplete: 'tel',
      maxLength: 20,
    }),
    password: (label: string) =>
      field('password', label, t('auth.passwordHint'), {
        type: 'password',
        autoComplete: 'new-password',
        maxLength: 128,
      }),
    loginPassword: field('loginPassword', t('auth.password'), t('auth.loginPasswordHint'), {
      type: 'password',
      autoComplete: 'current-password',
      maxLength: 128,
    }),
    email: field('email', t('auth.email'), t('auth.emailHint'), {
      type: 'email',
      autoComplete: 'email',
    }),
    code: field('code', t('auth.code'), '000000', {
      inputMode: 'numeric',
      autoComplete: 'one-time-code',
      maxLength: 6,
    }),
  };
}

export function Register() {
  const { t } = useFormat();
  const fields = useFields();
  const navigate = useNavigate();
  return (
    <AuthScreen
      title={t('auth.registerTitle')}
      intro={t('auth.registerIntro')}
      fields={[fields.displayName, fields.phone, fields.password(t('auth.password')), fields.email]}
      action={t('auth.registerAction')}
      botCheck
      onValid={async (values) => {
        const registrationId = await api.register({
          name: (values.displayName ?? '').trim(),
          phone: (values.phone ?? '').trim(),
          password: values.password ?? '',
          email: (values.email ?? '').trim(),
        });
        await navigate('/verify', { state: { registrationId } });
      }}
    >
      <Link to="/login" className={link}>
        {t('auth.haveAccount')}
      </Link>
    </AuthScreen>
  );
}

export function Verify() {
  const { t } = useFormat();
  const fields = useFields();
  const navigate = useNavigate();
  const errorText = useErrorText();
  const { registrationId } = useFlowState();
  const [resend, setResend] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  if (!registrationId) {
    return <Navigate to="/register" replace />;
  }

  const sendAgain = async () => {
    setSending(true);
    try {
      await api.resendCode(registrationId);
      setResend({ ok: true, text: t('auth.resent') });
    } catch (error) {
      setResend({ ok: false, text: errorText(error) });
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthScreen
      title={t('auth.verifyTitle')}
      intro={t('auth.verifyIntro')}
      fields={[fields.code]}
      action={t('auth.verifyAction')}
      onValid={async (values) => {
        await api.verify(registrationId, values.code ?? '');
        await navigate('/login', { replace: true, state: { notice: 'accountCreated' } });
      }}
    >
      <button type="button" className={link} disabled={sending} onClick={() => void sendAgain()}>
        {t('auth.resend')}
      </button>
      <p role="status" className={`text-caption ${resend?.ok ? 'text-success' : 'text-error'}`}>
        {resend?.text ?? ''}
      </p>
    </AuthScreen>
  );
}

export function Login() {
  const { t } = useFormat();
  const fields = useFields();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notice } = useFlowState();
  return (
    <AuthScreen
      title={t('auth.loginTitle')}
      intro={t('auth.loginIntro')}
      notice={notice ? t(`auth.${notice}`) : undefined}
      fields={[fields.phone, fields.loginPassword]}
      action={t('auth.loginAction')}
      botCheck
      onValid={async (values) => {
        const player = await api.login((values.phone ?? '').trim(), values.loginPassword ?? '');
        queryClient.clear();
        queryClient.setQueryData(ME_KEY, player);
        await navigate(savedReturn() ?? '/rooms');
      }}
    >
      {import.meta.env.VITE_GUEST_LOGIN === 'true' ? <GuestLogin /> : null}
      <Link to="/forgot" className={link}>
        {t('auth.forgotLink')}
      </Link>
      <Link to="/register" className={link}>
        {t('auth.createLink')}
      </Link>
    </AuthScreen>
  );
}

export function Forgot() {
  const { t } = useFormat();
  const fields = useFields();
  const navigate = useNavigate();
  return (
    <AuthScreen
      title={t('auth.forgotTitle')}
      intro={t('auth.forgotIntro')}
      fields={[fields.phone]}
      action={t('auth.forgotAction')}
      botCheck
      onValid={async (values) => {
        const resetId = await api.forgotPassword((values.phone ?? '').trim());
        await navigate('/reset', { state: { resetId } });
      }}
    >
      <Link to="/login" className={link}>
        {t('auth.backToLogin')}
      </Link>
    </AuthScreen>
  );
}

export function Reset() {
  const { t } = useFormat();
  const fields = useFields();
  const navigate = useNavigate();
  const { resetId } = useFlowState();

  if (!resetId) {
    return <Navigate to="/forgot" replace />;
  }

  return (
    <AuthScreen
      title={t('auth.resetTitle')}
      intro={t('auth.resetIntro')}
      fields={[fields.code, fields.password(t('auth.newPassword'))]}
      action={t('auth.resetAction')}
      onValid={async (values) => {
        await api.resetPassword(resetId, values.code ?? '', values.password ?? '');
        await navigate('/login', { replace: true, state: { notice: 'passwordSaved' } });
      }}
    >
      <Link to="/login" className={link}>
        {t('auth.backToLogin')}
      </Link>
    </AuthScreen>
  );
}
