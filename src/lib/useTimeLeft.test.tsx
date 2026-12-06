import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n';
import { useTimeLeft } from './useTimeLeft';

describe('time left', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('counts down in minutes and seconds', () => {
    const endsAt = Date.now() + 125_000;
    const { result } = renderHook(() => useTimeLeft(endsAt));
    expect(result.current).toBe('2:05');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe('2:00');
  });

  it('stops at zero', () => {
    const endsAt = Date.now() + 1000;
    const { result } = renderHook(() => useTimeLeft(endsAt));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe('0:00');
  });

  it('shows nothing without an end time', () => {
    const { result } = renderHook(() => useTimeLeft(null));
    expect(result.current).toBeNull();
  });
});
