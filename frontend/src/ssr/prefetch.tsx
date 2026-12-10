import { dehydrate, HydrationBoundary, QueryClient, type QueryKey } from '@tanstack/react-query';
import type { ReactNode } from 'react';

type ServerQuery = { queryKey: QueryKey; queryFn: () => unknown };

/**
 * Runs the given queries on the server and hands the results to the browser's
 * query cache, so the page renders with its data in the first HTML.
 * A failed query is simply left for the browser to retry.
 */
export async function prefetchQueries(queries: ServerQuery[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  await Promise.all(queries.map((query) => client.prefetchQuery(query)));
  return client;
}

export function Prefetched({ client, children }: { client: QueryClient; children: ReactNode }) {
  return <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>;
}

/** True when the backend answered that the item does not exist. */
export function isMissing(client: QueryClient, query: ServerQuery): boolean {
  const state = client.getQueryState(query.queryKey);
  if (!state) return false;
  if (state.status === 'success') return state.data == null;
  const error = state.error as { code?: string; message?: string } | null;
  return error?.code === 'NOT_FOUND' || /not found/i.test(error?.message ?? '');
}
