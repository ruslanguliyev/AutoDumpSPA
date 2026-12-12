import type { Metadata } from 'next';

import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { servicesBrandCatalogQuery, servicesListQuery } from '@/ssr/queries';
import { sectionMetadata } from '@/ssr/seo';

import View from './view';
import { FiltersSeed } from '@/features/filters/FiltersSeed';
import { filtersFromSearchParams } from '@/features/filters/utils/filtersFromParams';

type Params = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'services', '/services');
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Filters in the URL (?city=…&brands=…) are read here, so the HTML already
// holds the filtered list.
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const filters = filtersFromSearchParams('services', await searchParams);
  const client = await prefetchQueries([
    servicesListQuery(filters),
    servicesBrandCatalogQuery(String(filters.city ?? '')),
  ]);
  return (
    <Prefetched client={client}>
      <FiltersSeed domain="services" filters={filters}>
        <View />
      </FiltersSeed>
    </Prefetched>
  );
}
