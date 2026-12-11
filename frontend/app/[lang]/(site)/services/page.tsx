import type { Metadata } from 'next';

import { FILTER_DEFAULTS } from '@/features/filters/store/filters.defaults';
import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { servicesBrandCatalogQuery, servicesListQuery } from '@/ssr/queries';
import { sectionMetadata } from '@/ssr/seo';

import View from './view';

type Params = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'services', '/services');
}

// The first page of the list is in the HTML. Filters from the URL are applied
// in the browser right after it loads.
export default async function Page() {
  const client = await prefetchQueries([servicesListQuery(FILTER_DEFAULTS.services), servicesBrandCatalogQuery(FILTER_DEFAULTS.services?.city ?? '')]);
  return (
    <Prefetched client={client}>
      <View />
    </Prefetched>
  );
}
