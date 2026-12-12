import type { Metadata } from 'next';

import { carsCatalogQuery } from '@/ssr/queries';
import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { sectionMetadata } from '@/ssr/seo';

import View from './view';
import { FiltersSeed } from '@/features/filters/FiltersSeed';
import { filtersFromSearchParams } from '@/features/filters/utils/filtersFromParams';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'cars', '/cars');
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Filters in the URL (?brand=BMW&priceTo=20000) are read here, so the HTML
// already holds the filtered catalogue.
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const filters = filtersFromSearchParams('cars', await searchParams);
  const client = await prefetchQueries([carsCatalogQuery()]);
  return (
    <Prefetched client={client}>
      <FiltersSeed domain="cars" filters={filters}>
        <View />
      </FiltersSeed>
    </Prefetched>
  );
}
