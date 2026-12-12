import { useQuery } from '@tanstack/react-query';
import { sellerQuery } from '@/ssr/queries';

export const useSellerById = (sellerId, { enabled = true } = {}) => {
  const safeId = String(sellerId ?? '').trim();
  return useQuery({
    ...sellerQuery(safeId),
    enabled: enabled && Boolean(safeId),
    staleTime: 60_000,
  });
};
