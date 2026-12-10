import { notFound } from 'next/navigation';

import { isMissing, Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { specialistQuery } from '@/ssr/queries';

import View from './view';

export default async function Page({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { slug } = await params;
  const client = await prefetchQueries([specialistQuery(decodeURIComponent(slug))]);

  // A listing that does not exist is a real 404 for search engines.
  if (isMissing(client, specialistQuery(decodeURIComponent(slug)))) notFound();

  return (
    <Prefetched client={client}>
      <View />
    </Prefetched>
  );
}
