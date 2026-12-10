import { notFound } from 'next/navigation';

import { isMissing, Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { serviceQuery } from '@/ssr/queries';

import View from './view';

export default async function Page({ params }: { params: Promise<{ lang: string; idOrSlug: string }> }) {
  const { idOrSlug } = await params;
  const client = await prefetchQueries([serviceQuery(decodeURIComponent(idOrSlug))]);

  // A listing that does not exist is a real 404 for search engines.
  if (isMissing(client, serviceQuery(decodeURIComponent(idOrSlug)))) notFound();

  return (
    <Prefetched client={client}>
      <View />
    </Prefetched>
  );
}
