import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { post, setCsrfToken } from '../api/client';
import { useErrorText } from '../api/useErrorText';
import { ME_KEY } from '../app/queryClient';
import { buttonClass } from '../components/buttonClass';
import { useFormat } from '../i18n/format';
import { savedReturn } from '../lib/invite';

const words = {
  en: { action: 'Continue as guest', wait: 'Please wait…', note: 'For testing only' },
  bn: { action: 'অতিথি হিসেবে ঢুকুন', wait: 'একটু অপেক্ষা করুন…', note: 'শুধু পরীক্ষার জন্য' },
};

export function GuestLogin() {
  const { language } = useFormat();
  const errorText = useErrorText();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const text = words[language];

  const enter = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const session = await post<{ csrf_token: string }>('/auth/guest');
      setCsrfToken(session.csrf_token);
      const player = await api.me();
      queryClient.clear();
      queryClient.setQueryData(ME_KEY, player);
      await navigate(savedReturn() ?? '/rooms');
    } catch (error) {
      setProblem(errorText(error));
      setBusy(false);
    }
  };

  return (
    <div className="mb-2 flex w-full flex-col gap-1 text-center">
      <button
        type="button"
        className={buttonClass('second')}
        disabled={busy}
        onClick={() => void enter()}
      >
        {busy ? text.wait : text.action}
      </button>
      <p className="text-caption text-muted">{text.note}</p>
      {problem ? (
        <p role="alert" className="font-bold text-error">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
