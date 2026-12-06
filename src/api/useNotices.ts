import { useQuery } from '@tanstack/react-query';
import { api } from '.';

const REFRESH_MS = 30_000;

export function useNotices() {
  return useQuery({ queryKey: ['notices'], queryFn: api.getNotices, refetchInterval: REFRESH_MS });
}
