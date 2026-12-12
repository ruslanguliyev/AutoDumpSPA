import { useQuery } from '@tanstack/react-query';
import { serviceQuery } from '@/ssr/queries';

export const useService = (idOrSlug) => {
  const query = useQuery({
    ...serviceQuery(idOrSlug),
    enabled: !!idOrSlug,
    staleTime: 30_000,
  });

  return {
    service: query.data ?? null,
    isLoading: query.isLoading || query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
};
