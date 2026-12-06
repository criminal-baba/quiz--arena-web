import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../api';
import { isFinal, newKey } from '../../api/client';
import { useErrorText } from '../../api/useErrorText';
import { useNotices } from '../../api/useNotices';
import { buttonClass } from '../../components/buttonClass';
import { PageHeader } from '../../components/PageHeader';
import { CUSTOM_MAX_PLAYERS, CUSTOM_MIN_PLAYERS, ENTRY_FEE, maxWinners } from '../../game/rules';
import { useFormat } from '../../i18n/format';
import { isInviteCode, normalizeInvite } from '../../lib/invite';

const QUICK_SIZES = [2, 3, 5, 10];
const field = 'h-12.5 rounded-control border-2 bg-white px-4 text-body text-ink';

function CreateForm() {
  const { t, number } = useFormat();
  const errorText = useErrorText();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sizeText, setSizeText] = useState('5');
  const [winnerChoice, setWinnerChoice] = useState<number | null>(null);
  const attempt = useRef({ payload: '', key: '' });
  const paused = useNotices().data?.paused ?? false;
  const wallet = useQuery({ queryKey: ['wallet'], queryFn: api.getWallet });
  const rooms = useQuery({ queryKey: ['rooms'], queryFn: api.listRooms });

  const size = Number(sizeText);
  const sizeValid =
    /^[0-9]+$/.test(sizeText) && size >= CUSTOM_MIN_PLAYERS && size <= CUSTOM_MAX_PLAYERS;
  const limit = sizeValid ? maxWinners(size) : 1;
  const winners = winnerChoice === null ? limit : Math.min(winnerChoice, limit);
  const current = rooms.data?.find((room) => room.mine);
  const short = wallet.data ? wallet.data.balance < ENTRY_FEE : false;

  const create = useMutation({
    mutationFn: () => {
      const payload = `${size}:${winners}`;
      if (attempt.current.payload !== payload) {
        attempt.current = { payload, key: newKey() };
      }
      return api.createRoom(size, winners, attempt.current.key);
    },
    onError: (error) => {
      if (isFinal(error)) {
        attempt.current = { payload: '', key: '' };
      }
      void queryClient.invalidateQueries({ queryKey: ['notices'] });
    },
    onSuccess: async (roomId) => {
      await navigate(`/play/${roomId}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
        queryClient.invalidateQueries({ queryKey: ['rooms'] }),
      ]);
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sizeValid && !create.isPending) {
      create.mutate();
    }
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3.5">
      <h2 className="text-heading font-bold">{t('custom.createTitle')}</h2>
      <div className="flex flex-col gap-2">
        <label htmlFor="room-size" className="font-bold">
          {t('custom.players')}
        </label>
        <input
          id="room-size"
          inputMode="numeric"
          maxLength={3}
          value={sizeText}
          aria-invalid={!sizeValid}
          onChange={(event) => setSizeText(event.target.value.trim())}
          className={`${field} ${sizeValid ? 'border-field' : 'border-error'}`}
        />
        <div className="grid grid-cols-4 gap-2">
          {QUICK_SIZES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={size === option}
              onClick={() => setSizeText(String(option))}
              className={`press min-h-11 rounded-chip border-2 font-bold ${
                size === option
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-white text-ink'
              }`}
            >
              {number(option)}
            </button>
          ))}
        </div>
        {sizeValid ? null : (
          <p role="alert" className="text-caption font-bold text-error">
            {t('custom.sizeError')}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="room-winners" className="font-bold">
          {t('custom.winners')}
        </label>
        <select
          id="room-winners"
          value={winners}
          disabled={!sizeValid}
          onChange={(event) => setWinnerChoice(Number(event.target.value))}
          className={`${field} border-field`}
        >
          {Array.from({ length: limit }, (_, index) => (
            <option key={index + 1} value={index + 1}>
              {number(index + 1)}
            </option>
          ))}
        </select>
        <p className="text-caption text-muted">
          {t('custom.winnersHint', { value: number(limit) })}
        </p>
      </div>
      <p className="text-muted">{t('room.winRule')}</p>
      <p className="text-muted">{t('custom.note')}</p>
      {short ? <p className="font-bold text-error">{t('room.noCoins')}</p> : null}
      {current ? (
        <div className="flex flex-col">
          <p className="font-bold text-error">{t('room.busy')}</p>
          <Link
            to={`/play/${current.id}`}
            className="flex min-h-11 items-center font-bold text-primary underline"
          >
            {t('room.return')}
          </Link>
        </div>
      ) : null}
      {create.isError && !current ? (
        <p role="alert" className="font-bold text-error">
          {errorText(create.error)}
        </p>
      ) : null}
      <button
        type="submit"
        className={buttonClass()}
        disabled={!sizeValid || create.isPending || short || paused || Boolean(current)}
      >
        {create.isPending ? t('custom.creating') : t('custom.create', { value: number(ENTRY_FEE) })}
      </button>
    </form>
  );
}

function CodeForm() {
  const { t } = useFormat();
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = normalizeInvite(value);
    if (!isInviteCode(code)) {
      setInvalid(true);
      return;
    }
    void navigate(`/join/${code}`);
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-2">
      <h2 className="text-heading font-bold">{t('custom.joinTitle')}</h2>
      <label htmlFor="invite-code" className="font-bold">
        {t('custom.code')}
      </label>
      <input
        id="invite-code"
        autoCapitalize="characters"
        autoComplete="off"
        maxLength={12}
        placeholder={t('custom.codeHint')}
        value={value}
        aria-invalid={invalid}
        onChange={(event) => {
          setValue(event.target.value);
          setInvalid(false);
        }}
        className={`${field} ${invalid ? 'border-error' : 'border-field'}`}
      />
      {invalid ? (
        <p role="alert" className="text-caption font-bold text-error">
          {t('custom.codeError')}
        </p>
      ) : null}
      <button type="submit" className={buttonClass('second')}>
        {t('custom.find')}
      </button>
    </form>
  );
}

export default function CustomRoom() {
  const { t } = useFormat();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <Link to="/rooms" className="flex min-h-11 items-center font-bold text-primary">
        ← {t('common.back')}
      </Link>
      <PageHeader over={t('custom.over')} title={t('custom.title')} />
      <CreateForm />
      <hr className="border-t-2 border-tint" />
      <CodeForm />
    </div>
  );
}
