import { useQuery } from '@tanstack/react-query';
import { ME_KEY } from '../app/queryClient';
import { api } from '.';

export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: api.me, staleTime: 60_000 });
}
