import type { Metadata } from 'next';

import { getDefaultFilters } from '@/features/filters/store/filters.defaults';
import {
  homeFeaturedAutosQuery,
  homeRecommendedPartsQuery,
  servicesBrandCatalogQuery,
  servicesListQuery,
  specialistsListQuery,
} from '@/ssr/queries';
import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { sectionMetadata } from '@/ssr/seo';

import View from './view';

type Params = { params: Promise<{ lang: string }> };

// The home page is the same for everyone, so it is built once per language and
// rebuilt in the background at most every 5 minutes (ISR). Visitors get a ready
// page with listings in it instead of waiting for the backend.
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'home', '/');
}

export default async function Page() {
  const services = getDefaultFilters('services');
  const client = await prefetchQueries([
    homeRecommendedPartsQuery(),
    homeFeaturedAutosQuery(),
    servicesListQuery(services),
    servicesBrandCatalogQuery(String(services.city ?? '')),
    specialistsListQuery({}),
  ]);
  return (
    <Prefetched client={client}>
      <View />
    </Prefetched>
  );
}
