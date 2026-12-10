import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { sellerPartsQuery, sellerQuery, sellerVehiclesQuery } from '@/ssr/queries';

import View from './view';

export default async function Page({ params }: { params: Promise<{ lang: string; sellerId: string }> }) {
  const { sellerId } = await params;
  const client = await prefetchQueries([sellerQuery(sellerId), sellerVehiclesQuery(sellerId), sellerPartsQuery(sellerId)]);

  return (
    <Prefetched client={client}>
      <View />
    </Prefetched>
  );
}
