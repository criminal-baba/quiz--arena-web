import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { useErrorText } from '../../api/useErrorText';
import { buttonClass } from '../../components/buttonClass';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { useFormat } from '../../i18n/format';
import { fieldRules, type FieldRule } from './rules';

export interface FieldSpec {
  rule: FieldRule;
  label: string;
  hint: string;
  input: InputHTMLAttributes<HTMLInputElement>;
}

export type FormValues = Partial<Record<FieldRule, string>>;

export function AuthScreen({
  title,
  intro,
  notice,
  fields,
  action,
  botCheck = false,
  onValid,
  children,
}: {
  title: string;
  intro: string;
  notice?: string;
  fields: FieldSpec[];
  action: string;
  botCheck?: boolean;
  onValid: (values: FormValues) => Promise<void>;
  children: ReactNode;
}) {
  const { t } = useFormat();
  const errorText = useErrorText();
  const [invalid, setInvalid] = useState<FieldRule[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) {
      return;
    }
    const data = new FormData(event.currentTarget);
    const values: FormValues = {};
    for (const field of fields) {
      values[field.rule] = String(data.get(field.rule) ?? '');
    }
    const failed = fields
      .map((field) => field.rule)
      .filter((rule) => !fieldRules[rule](values[rule] ?? ''));
    setInvalid(failed);
    setProblem(null);
    if (failed.length > 0) {
      const first = event.currentTarget.elements.namedItem(failed[0]!);
      if (first instanceof HTMLInputElement) {
        first.focus();
      }
      return;
    }
    setBusy(true);
    try {
      await onValid(values);
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md animate-enter flex-col gap-4 px-5 py-4">
      <header className="rounded-panel bg-strong px-5 py-5 text-white">
        <p className="font-bold">{t('app.name')}</p>
        <h1 className="text-title font-bold">{title}</h1>
      </header>
      {notice ? (
        <p role="status" className="font-bold text-success">
          {notice}
        </p>
      ) : null}
      <p className="text-muted">{intro}</p>
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3.5">
        {fields.map((field) => {
          const failed = invalid.includes(field.rule);
          const errorId = `${field.rule}-error`;
          return (
            <div key={field.rule} className="flex flex-col gap-1">
              <label htmlFor={field.rule} className="font-bold">
                {field.label}
              </label>
              <input
                {...field.input}
                id={field.rule}
                name={field.rule}
                placeholder={field.hint}
                aria-invalid={failed}
                aria-describedby={failed ? errorId : undefined}
                className={`h-12.5 rounded-control border-2 bg-white px-4 text-body text-ink ${failed ? 'border-error' : 'border-field'}`}
              />
              {failed ? (
                <p id={errorId} role="alert" className="text-caption font-bold text-error">
                  {t(`errors.${field.rule}`)}
                </p>
              ) : null}
            </div>
          );
        })}
        {botCheck ? (
          <p className="rounded-control border-2 border-dashed border-perforation p-3 text-center text-caption text-muted">
            {t('auth.botCheck')}
          </p>
        ) : null}
        {problem ? (
          <p role="alert" className="font-bold text-error">
            {problem}
          </p>
        ) : null}
        <button type="submit" className={buttonClass()} disabled={busy}>
          {busy ? t('auth.wait') : action}
        </button>
      </form>
      <div className="flex flex-col items-center">{children}</div>
      <div className="mt-auto flex flex-col gap-3">
        <LanguageSwitch />
      </div>
    </div>
  );
}
