export const hex = (character: string) => character.repeat(64);

export function wireRoom(id: string, changes: Record<string, unknown> = {}) {
  return {
    id,
    size: 5,
    status: 'open',
    entry_fee: 10,
    seats_taken: 2,
    winner_places: 2,
    expires_at: null,
    has_bots: false,
    joined: false,
    fairness_code: hex('f'),
    is_private: false,
    is_host: false,
    invite_code: null,
    ...changes,
  };
}

export function resultRow(rank: number, name: string, changes: Record<string, unknown> = {}) {
  return {
    rank,
    display_name: name,
    correct_count: 5,
    score: 50,
    total_time_ms: 12345,
    is_winner: false,
    is_you: false,
    is_bot: false,
    entry_id: `entry-${rank}`,
    wrong_count: 2,
    unanswered_count: 8,
    draw_number: hex(String(rank)),
    decided_by_draw: false,
    ...changes,
  };
}

export function resultsBody(
  rows: ReturnType<typeof resultRow>[],
  changes: Record<string, unknown> = {},
) {
  return {
    room_id: 'g1',
    size: 5,
    winner_places: 2,
    has_bots: false,
    results: rows,
    draw: { fairness_code: hex('a'), secret_key: hex('b'), results_fingerprint: hex('c') },
    ...changes,
  };
}

export const winnerRows = () => [
  resultRow(1, 'Rafi', { is_you: true, is_winner: true, score: 80, correct_count: 9 }),
  resultRow(2, 'Mim', { is_winner: true }),
  resultRow(3, 'Arif'),
];
