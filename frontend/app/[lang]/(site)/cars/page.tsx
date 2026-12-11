import type { Metadata } from 'next';

import { carsCatalogQuery } from '@/ssr/queries';
import { Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { sectionMetadata } from '@/ssr/seo';

import View from './view';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'cars', '/cars');
}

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
