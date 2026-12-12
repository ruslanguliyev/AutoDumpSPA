import type { Metadata } from 'next';

import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { normalizeSpecialistsFilters, specialistsListQuery } from '@/ssr/queries';
import { sectionMetadata } from '@/ssr/seo';

import View from './view';
import { FiltersSeed } from '@/features/filters/FiltersSeed';
import { filtersFromSearchParams } from '@/features/filters/utils/filtersFromParams';

type Params = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'specialists', '/specialists');
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Filters in the URL (?brand=…&specialization=…) are read here, so the HTML
// already holds the filtered list.
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const filters = filtersFromSearchParams('specialists', await searchParams);
  const client = await prefetchQueries([specialistsListQuery(normalizeSpecialistsFilters(filters))]);
  return (
    <Prefetched client={client}>
      <FiltersSeed domain="specialists" filters={filters}>
        <View />
      </FiltersSeed>
    </Prefetched>
  );
}
