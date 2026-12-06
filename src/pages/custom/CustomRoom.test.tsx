import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../../api/client';
import { useGame } from '../../game/store';
import i18n from '../../i18n';
import { failure, fakeApi, type Call } from '../../test/fakeApi';
import { openRoute, stubSocket } from '../../test/render';
import { wireRoom } from '../../test/wire';

const sizeInput = () => screen.getByLabelText(/Number of players/);
const winnersSelect = () => screen.getByLabelText('Number of winners') as HTMLSelectElement;
const winnerOptions = () => within(winnersSelect()).getAllByRole('option');
const createButton = () => screen.getByRole('button', { name: /Create and pay|Creating/ });
const setSize = (value: string) => fireEvent.change(sizeInput(), { target: { value } });

const created = {
  status: 201,
  body: { room: wireRoom('new-room', { joined: true, is_private: true }), balance: 90 },
};

async function openForm(overrides: Parameters<typeof fakeApi>[0] = {}) {
  const api = fakeApi(overrides);
  const router = openRoute('/custom');
  await screen.findByLabelText('Number of winners');
  return { ...api, router };
}

describe('create a friends room', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    stubSocket();
    useGame.getState().reset();
    await i18n.changeLanguage('en');
  });

  afterEach(() => vi.unstubAllGlobals());

  it('starts with 5 players and the most winners allowed', async () => {
    await openForm();
    expect(sizeInput()).toHaveValue('5');
    expect(winnerOptions()).toHaveLength(2);
    expect(winnersSelect()).toHaveValue('2');
    expect(createButton()).toBeEnabled();
  });

  it.each([
    ['2', 1],
    ['3', 1],
    ['7', 2],
    ['10', 4],
    ['49', 19],
    ['50', 24],
    ['100', 48],
  ])('allows at most the right number of winners for %s players', async (size, winners) => {
    await openForm();
    setSize(size);
    expect(winnerOptions()).toHaveLength(winners);
    expect(winnersSelect()).toHaveValue(String(winners));
  });

  it('lets the host choose fewer winners but not more', async () => {
    await openForm();
    setSize('20');
    expect(winnerOptions()).toHaveLength(8);
    fireEvent.change(winnersSelect(), { target: { value: '3' } });
    expect(winnersSelect()).toHaveValue('3');
    setSize('5');
    expect(winnersSelect()).toHaveValue('2');
    setSize('2');
    expect(winnersSelect()).toHaveValue('1');
    expect(screen.queryByRole('option', { name: '2' })).not.toBeInTheDocument();
  });

  it.each(['1', '101', '0', 'abc', '', '5.5', '-3'])('does not allow %j players', async (size) => {
    await openForm();
    setSize(size);
    expect(screen.getByText('Choose from 2 to 100 players.')).toBeInTheDocument();
    expect(createButton()).toBeDisabled();
    expect(winnersSelect()).toBeDisabled();
  });

  it('uses the quick size buttons', async () => {
    await openForm();
    fireEvent.click(screen.getByRole('button', { name: '10' }));
    expect(sizeInput()).toHaveValue('10');
    expect(screen.getByRole('button', { name: '10' })).toHaveAttribute('aria-pressed', 'true');
    expect(winnerOptions()).toHaveLength(4);
  });

  it('creates the room, sends the choice and opens the waiting room', async () => {
    const { calls, router } = await openForm({ 'POST /rooms/custom': () => created });
    setSize('7');
    fireEvent.change(winnersSelect(), { target: { value: '1' } });
    fireEvent.click(createButton());
    await waitFor(() => expect(router.state.location.pathname).toBe('/play/new-room'));
    const post = calls.find((call) => call.path === '/rooms/custom')!;
    expect(post.body).toEqual({ size: 7, winners: 1 });
    expect(post.headers['Idempotency-Key']).toMatch(/^[0-9a-f]{32}$/);
  });

  it('retries with the same key when the answer was lost, and a new key after a change', async () => {
    const keys: string[] = [];
    let attempts = 0;
    const { router } = await openForm({
      'POST /rooms/custom': (call: Call) => {
        keys.push(call.headers['Idempotency-Key']!);
        attempts += 1;
        return attempts < 3 ? failure(503, 'service_unavailable') : created;
      },
    });
    fireEvent.click(createButton());
    await screen.findByRole('alert');
    fireEvent.click(createButton());
    await waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[1]).toBe(keys[0]);
    await screen.findByRole('alert');
    setSize('6');
    fireEvent.click(createButton());
    await waitFor(() => expect(router.state.location.pathname).toBe('/play/new-room'));
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('shows why the server refused', async () => {
    await openForm({ 'POST /rooms/custom': () => failure(409, 'not_enough_questions') });
    fireEvent.click(createButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('not enough questions');
    expect(createButton()).toBeEnabled();
  });

  it('does not allow creating a room without enough coins', async () => {
    await openForm({
      'GET /me/coins': () => ({ body: { balance: 5, entries: [], next_before: null } }),
    });
    await screen.findByText('You do not have enough free coins for this room.');
    expect(createButton()).toBeDisabled();
  });

  it('does not allow creating a room while already in another room', async () => {
    await openForm({
      'GET /rooms': () => ({ body: [wireRoom('mine', { joined: true })] }),
    });
    await screen.findByText(/You are already in another room/);
    expect(screen.getByRole('link', { name: 'Go back to your room' })).toHaveAttribute(
      'href',
      '/play/mine',
    );
    expect(createButton()).toBeDisabled();
  });

  it('shows the same page in Bangla', async () => {
    await i18n.changeLanguage('bn');
    fakeApi();
    openRoute('/custom');
    expect(await screen.findByLabelText('বিজয়ীর সংখ্যা')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /রুম তৈরি করুন/ })).toBeInTheDocument();
  });
});

describe('join with a code', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    stubSocket();
    await i18n.changeLanguage('en');
  });

  afterEach(() => vi.unstubAllGlobals());

  it('asks for a complete code', async () => {
    await openForm();
    fireEvent.change(screen.getByLabelText('Invite code'), { target: { value: 'ABC' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find room' }));
    expect(screen.getByText('Enter the 8-character code.')).toBeInTheDocument();
  });

  it.each(['ABCDEF20', 'ABCDEFGO', 'ABCDEFGI'])(
    'refuses a code with lookalikes (%s)',
    async (code) => {
      await openForm();
      fireEvent.change(screen.getByLabelText('Invite code'), { target: { value: code } });
      fireEvent.click(screen.getByRole('button', { name: 'Find room' }));
      expect(screen.getByText('Enter the 8-character code.')).toBeInTheDocument();
    },
  );

  it('cleans the code and opens the invite page', async () => {
    const { router } = await openForm();
    fireEvent.change(screen.getByLabelText('Invite code'), { target: { value: ' abcd-ef23 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find room' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/join/ABCDEF23'));
  });
});
