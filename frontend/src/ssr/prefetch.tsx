import { dehydrate, HydrationBoundary, QueryClient, type QueryKey } from '@tanstack/react-query';
import { cache, type ReactNode } from 'react';

type ServerQuery = { queryKey: QueryKey; queryFn: () => unknown };

/**
 * Runs the given queries on the server and hands the results to the browser's
 * query cache, so the page renders with its data in the first HTML.
 * A failed query is simply left for the browser to retry.
 */
export async function prefetchQueries(queries: ServerQuery[]) {
  const client = getRequestQueryClient();
  await Promise.all(queries.map((query) => client.prefetchQuery(query)));
  return client;
}

/**
 * One query cache per request, shared by generateMetadata and the page, so the
 * listing is fetched from the backend once.
 */
export const getRequestQueryClient = cache(
  () => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } }),
);

/** Loads one query on the server and returns its data (null when it failed). */
export async function loadQuery<T = unknown>(query: ServerQuery): Promise<T | null> {
  const client = getRequestQueryClient();
  await client.prefetchQuery(query);
  return (client.getQueryData(query.queryKey) as T | undefined) ?? null;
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
