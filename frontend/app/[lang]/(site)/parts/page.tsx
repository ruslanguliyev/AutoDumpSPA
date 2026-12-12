import type { Metadata } from 'next';

import { sanitizeFilters } from '@/parts/utils/filterParts';
import { partsListQuery, partsOptionsQuery } from '@/ssr/queries';
import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { sectionMetadata } from '@/ssr/seo';

import View from './view';
import { FiltersSeed } from '@/features/filters/FiltersSeed';
import { filtersFromSearchParams } from '@/features/filters/utils/filtersFromParams';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'parts', '/parts');
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Filters in the URL (?q=…&category=…) are read here, so the HTML already holds
// the filtered list.
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const filters = filtersFromSearchParams('parts', await searchParams);
  const client = await prefetchQueries([partsOptionsQuery(), partsListQuery(sanitizeFilters(filters))]);
  return (
    <Prefetched client={client}>
      <FiltersSeed domain="parts" filters={filters}>
        <View />
      </FiltersSeed>
    </Prefetched>
  );
}
