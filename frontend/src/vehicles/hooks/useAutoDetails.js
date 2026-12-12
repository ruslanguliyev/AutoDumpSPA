import { useQuery } from '@tanstack/react-query';
import { autoDetailQuery } from '@/ssr/queries';


export const useAutoDetails = (id) => {
  const safeId = String(id ?? '').trim();

  return useQuery({
    ...autoDetailQuery(safeId),
    enabled: Boolean(safeId),
    staleTime: 30_000,
  });
};
