import type { Metadata } from 'next';

import { sectionMetadata } from '@/ssr/seo';

import View from './view';
import { FiltersSeed } from '@/features/filters/FiltersSeed';
import { filtersFromSearchParams } from '@/features/filters/utils/filtersFromParams';

type Params = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'sellers', '/sellers');
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// The list loads in the browser; the filter controls start from the URL.
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const filters = filtersFromSearchParams('sellers', await searchParams);
  return (
    <FiltersSeed domain="sellers" filters={filters}>
      <View />
    </FiltersSeed>
  );
}
