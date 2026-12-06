import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../api/client';
import i18n from '../i18n';
import { fakeApi } from '../test/fakeApi';
import { openRoute } from '../test/render';
import { hex, resultRow, resultsBody, winnerRows } from '../test/wire';

const showResult = (rows = winnerRows(), changes: Record<string, unknown> = {}) =>
  fakeApi({ 'GET /rooms/g1/results': () => ({ body: resultsBody(rows, changes) }) });

describe('result page', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the player as a winner with points, answer counts and exact time', async () => {
    showResult();
    openRoute('/results/g1');
    expect(await screen.findByText('Winner')).toBeInTheDocument();
    const stats = within(screen.getByText('points').closest('dl')!);
    expect(stats.getByText('80')).toBeInTheDocument();
    expect(stats.getByText('9 / 15')).toBeInTheDocument();
    expect(stats.getByText('wrong').nextSibling).toHaveTextContent('2');
    expect(stats.getByText('empty').nextSibling).toHaveTextContent('8');
    expect(stats.getByText('12.345 s')).toBeInTheDocument();
  });

  it('describes every row of the ranking and marks winners', async () => {
    showResult();
    openRoute('/results/g1');
    const list = await screen.findByRole('list');
    expect(within(list).getByText('Mim')).toBeInTheDocument();
    expect(within(list).getAllByText('5 right · 2 wrong · 8 empty')).toHaveLength(2);
    expect(within(list).getByText('80 pts')).toBeInTheDocument();
  });

  it('says when a tie was settled by the random draw', async () => {
    const rows = winnerRows();
    rows[1] = { ...rows[1]!, decided_by_draw: true };
    showResult(rows);
    openRoute('/results/g1');
    expect(await screen.findByText('Tie settled by random draw')).toBeInTheDocument();
  });

  it('says there is no winner when nobody had a correct answer', async () => {
    showResult([
      resultRow(1, 'Rafi', { is_you: true, correct_count: 0, score: -8, wrong_count: 2 }),
      resultRow(2, 'Mim', { correct_count: 0, score: 0, wrong_count: 0, unanswered_count: 15 }),
    ]);
    openRoute('/results/g1');
    expect(await screen.findByText('No winner')).toBeInTheDocument();
    expect(screen.getByText('-8 pts')).toBeInTheDocument();
  });

  it('explains that a win needs a correct answer', async () => {
    showResult([
      resultRow(1, 'Mim', { is_winner: true }),
      resultRow(2, 'Rafi', { is_you: true, correct_count: 0, score: 0 }),
    ]);
    openRoute('/results/g1');
    expect(await screen.findByText('A win needs 1 correct answer')).toBeInTheDocument();
  });

  it('shows who is outside the winning places', async () => {
    showResult([resultRow(1, 'Mim', { is_winner: true }), resultRow(2, 'Rafi', { is_you: true })]);
    openRoute('/results/g1');
    expect(await screen.findByText('Up to 2 winners')).toBeInTheDocument();
  });

  it('still shows an older result that has no wrong count or draw', async () => {
    showResult(
      [
        resultRow(1, 'Rafi', {
          is_you: true,
          is_winner: true,
          wrong_count: null,
          unanswered_count: null,
          draw_number: null,
          entry_id: null,
        }),
      ],
      { draw: null },
    );
    openRoute('/results/g1');
    expect(await screen.findByText('Winner')).toBeInTheDocument();
    expect(screen.getAllByText('5 / 15').length).toBeGreaterThan(0);
    expect(screen.queryByText('wrong')).not.toBeInTheDocument();
    expect(screen.queryByText('Check the random draw')).not.toBeInTheDocument();
  });

  it('shows the result in Bangla', async () => {
    showResult();
    await i18n.changeLanguage('bn');
    openRoute('/results/g1');
    expect(await screen.findByText('বিজয়ী')).toBeInTheDocument();
    expect(screen.getByText('র‍্যান্ডম ড্র যাচাই করুন')).toBeInTheDocument();
  });
});

describe('draw check', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    localStorage.clear();
    await i18n.changeLanguage('en');
    showResult();
  });

  afterEach(() => {
    Reflect.deleteProperty(URL, 'createObjectURL');
    Reflect.deleteProperty(URL, 'revokeObjectURL');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the code, key and the player draw number', async () => {
    openRoute('/results/g1');
    await screen.findByText('Check the random draw');
    const section = screen.getByText('Check the random draw').closest('details')!;
    expect(within(section).getAllByText(hex('a')).length).toBeGreaterThan(0);
    expect(within(section).getByText(hex('b'))).toBeInTheDocument();
    expect(within(section).getByText(hex('1'))).toBeInTheDocument();
  });

  it.each([
    [hex('a'), 'Same as the code this device saved before the game.'],
    [hex('9'), 'This is not the code this device saved before the game.'],
    [null, 'This device did not save a code before the game.'],
  ])('compares with the code saved on this device (%s)', async (saved, message) => {
    if (saved) {
      localStorage.setItem('quiz-arena-fairness:g1', saved);
    }
    openRoute('/results/g1');
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('saves a check file with the full result', async () => {
    const saved: Blob[] = [];
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => {
        saved.push(blob);
        return 'blob:check';
      },
      revokeObjectURL: () => {},
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    openRoute('/results/g1');
    fireEvent.click(await screen.findByRole('button', { name: 'Save check file' }));
    expect(click).toHaveBeenCalledOnce();
    const file = JSON.parse(await saved[0]!.text());
    expect(file.draw.secret_key).toBe(hex('b'));
    expect(file.results).toHaveLength(3);
  });
});

describe('review', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    await i18n.changeLanguage('en');
  });

  afterEach(() => vi.unstubAllGlobals());

  it('shows the points of right, wrong and unanswered questions', async () => {
    const question = (position: number, choice: number | null, points: number) => ({
      position,
      text_en: `Question ${position}?`,
      text_bn: `প্রশ্ন ${position}`,
      options_en: ['alpha', 'beta', 'gamma', 'delta'],
      options_bn: ['ক', 'খ', 'গ', 'ঘ'],
      correct_index: 0,
      your_choice: choice,
      is_correct: choice === 0,
      elapsed_ms: choice === null ? null : 900,
      points,
    });
    fakeApi({
      'GET /rooms/g1/review': () => ({
        body: {
          room_id: 'g1',
          questions: [question(1, 0, 10), question(2, 1, -4), question(3, null, 0)],
        },
      }),
    });
    openRoute('/results/g1/review');
    expect(await screen.findByText('Correct · +10 points')).toBeInTheDocument();
    expect(screen.getByText(/Wrong \([-−]4 points\) · correct answer: alpha/)).toBeInTheDocument();
    expect(screen.getByText('0 points · correct answer: alpha')).toBeInTheDocument();
    expect(screen.getByText('No answer · counted as 5 s')).toBeInTheDocument();
  });
});
