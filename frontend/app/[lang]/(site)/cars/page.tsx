import { carsCatalogQuery } from '@/ssr/queries';
import { Prefetched, prefetchQueries } from '@/ssr/prefetch';

import View from './view';

// The first page of the catalogue is in the HTML. Filters from the URL are
// applied in the browser right after it loads.
export default async function Page() {
  const client = await prefetchQueries([carsCatalogQuery()]);
  return (
    <Prefetched client={client}>
      <View />
    </Prefetched>
  );
}
