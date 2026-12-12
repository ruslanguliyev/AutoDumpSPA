import { useQuery } from '@tanstack/react-query';
import { partDetailQuery } from '@/ssr/queries';

export const usePartDetails = (partId) => {
  const safeId = String(partId ?? '').trim();

  return useQuery({
    ...partDetailQuery(safeId),
    enabled: Boolean(safeId),
    staleTime: 30_000,
  });
};
