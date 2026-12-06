import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGame } from '../../game/store';
import '../../i18n';
import { QuestionScreen } from './QuestionScreen';

const setOnline = (online: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
};

const sender = vi.fn(() => true);

describe('question screen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sender.mockClear();
    const now = Date.now();
    useGame.setState({
      phase: 'question',
      roomId: 'room',
      connected: true,
      now,
      questionEndsAt: now + 5000,
      question: {
        number: 1,
        text: { en: 'Which is largest?', bn: 'কোনটি বড়?' },
        options: { en: ['One', 'Two', 'Three', 'Four'], bn: ['১', '২', '৩', '৪'] },
      },
      pick: null,
      answered: [],
      sender,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    useGame.getState().reset();
  });

  it('shows sending first and received only after the server confirms', () => {
    render(<QuestionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Three' }));
    expect(sender).toHaveBeenCalledWith(1, 2);
    expect(screen.getByText('Sending your answer…')).toBeInTheDocument();
    expect(screen.queryByText('Answer received')).not.toBeInTheDocument();
    act(() => {
      useGame
        .getState()
        .receive({ type: 'answer_result', position: 1, accepted: true, reason: null });
    });
    expect(screen.getByText('Answer received')).toBeInTheDocument();
  });

  it('says when an answer was too late to count', () => {
    render(<QuestionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'One' }));
    act(() => {
      useGame
        .getState()
        .receive({ type: 'answer_result', position: 1, accepted: false, reason: 'late' });
    });
    expect(screen.getByText('Answer not counted. It arrived too late.')).toBeInTheDocument();
  });

  it('does not show a pick that could not be sent', () => {
    sender.mockReturnValueOnce(false);
    render(<QuestionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'One' }));
    expect(screen.getByText('Tap one answer. You can answer once.')).toBeInTheDocument();
  });

  it('locks every answer after one pick', () => {
    render(<QuestionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Three' }));
    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });

  it('locks the answers when time is up', () => {
    render(<QuestionScreen />);
    act(() => {
      vi.advanceTimersByTime(5100);
      useGame.getState().tick();
    });
    expect(screen.getByText('Time is up.')).toBeInTheDocument();
    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });

  it('never says whether an answer is right during the round', () => {
    const { container } = render(<QuestionScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Three' }));
    expect(container.textContent).not.toMatch(/correct|wrong/i);
  });

  it.each(['browser', 'server'])('pauses answers when the %s connection is lost', (lost) => {
    render(<QuestionScreen />);
    if (lost === 'browser') {
      setOnline(false);
    } else {
      act(() => useGame.getState().disconnected());
    }
    expect(screen.getByText('Reconnecting…')).toBeInTheDocument();
    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });
});
