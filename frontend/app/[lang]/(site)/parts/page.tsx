import type { Metadata } from 'next';

import { FILTER_DEFAULTS } from '@/features/filters/store/filters.defaults';
import { sanitizeFilters } from '@/parts/utils/filterParts';
import { partsListQuery, partsOptionsQuery } from '@/ssr/queries';
import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { sectionMetadata } from '@/ssr/seo';

import View from './view';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'parts', '/parts');
}

// The first page of the catalogue is in the HTML. Filters from the URL are
// applied in the browser right after it loads.
export default async function Page() {
  const client = await prefetchQueries([partsOptionsQuery(), partsListQuery(sanitizeFilters(FILTER_DEFAULTS.parts))]);
  return (
    <Prefetched client={client}>
      <View />
    </Prefetched>
  );
}
