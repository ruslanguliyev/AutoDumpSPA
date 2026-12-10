import { notFound } from 'next/navigation';

import { isMissing, Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { autoDetailQuery } from '@/ssr/queries';

import View from './view';

export default async function Page({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { id } = await params;
  const client = await prefetchQueries([autoDetailQuery(id)]);

  // A listing that does not exist is a real 404 for search engines.
  if (isMissing(client, autoDetailQuery(id))) notFound();

  return (
    <Prefetched client={client}>
      <View />
    </Prefetched>
  );
}
