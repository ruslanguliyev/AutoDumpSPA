import { useQuery } from '@tanstack/react-query';
import { sellerPartsQuery, sellerVehiclesQuery } from '@/ssr/queries';


const EMPTY = [];

/**
 * Published vehicles and parts of one seller, loaded from the backend.
 * `enabled` lets callers skip the requests when the data is passed in from outside.
 */
export const useSellerListings = (sellerId, { enabled = true } = {}) => {
  const id = String(sellerId ?? '').trim();
  const active = enabled && Boolean(id);

  const vehiclesQuery = useQuery({
    ...sellerVehiclesQuery(id),
    enabled: active,
    staleTime: 30_000,
  });

  const partsQuery = useQuery({
    ...sellerPartsQuery(id),
    enabled: active,
    staleTime: 30_000,
  });

  return {
    vehicles: vehiclesQuery.data ?? EMPTY,
    parts: partsQuery.data?.items ?? EMPTY,
    isLoading: active && (vehiclesQuery.isLoading || partsQuery.isLoading),
    error: vehiclesQuery.error ?? partsQuery.error ?? null,
  };
};
