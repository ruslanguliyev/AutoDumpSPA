import { notifySessionExpired } from '@/lib/authToken';

/**
 * Single GraphQL client for the whole app.
 *
 * - Endpoint: VITE_API_URL (falls back to legacy VITE_GRAPHQL_ENDPOINT, then localhost:4000).
 * - The auth token from localStorage is attached automatically.
 *   Pass `token` explicitly to override it (or `null` to send the request anonymously).
 */
export const GQL_URL: string =
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_GRAPHQL_ENDPOINT ??
  'http://localhost:4000/graphql';

/**
 * Where a request goes. In the browser that is GQL_URL (often the relative
 * "/graphql"); on the server, which has no origin, it is the backend itself.
 */
const requestUrl = (): string => {
  if (typeof window !== 'undefined' || /^https?:/i.test(GQL_URL)) return GQL_URL;
  const backend = process.env.BACKEND_ORIGIN ?? 'http://localhost:4000';
  return `${backend.replace(/\/+$/, '')}${GQL_URL.startsWith('/') ? GQL_URL : `/${GQL_URL}`}`;
};

export const TOKEN_STORAGE_KEY = 'autobaz-token';

const readStoredToken = (): string | null =>
  typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_STORAGE_KEY);

type GraphQLResponse<T> = {
  data?: T | null;
  errors?: Array<{ message: string; extensions?: { code?: string } }>;
};

export class GraphQLRequestError extends Error {
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'GraphQLRequestError';
    this.code = code;
  }
}

export async function gqlRequest<T = unknown>(
  query: string,
  variables?: Record<string, unknown>,
  token?: string | null,
  init?: { signal?: AbortSignal },
): Promise<T> {
  const authToken = token === undefined ? readStoredToken() : token;

  const res = await fetch(requestUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
    signal: init?.signal,
  });

  // GraphQL errors arrive with HTTP 200 or 4xx plus a JSON body: prefer their message.
  let json: GraphQLResponse<T> | null = null;
  try {
    json = (await res.json()) as GraphQLResponse<T>;
  } catch {
    // not JSON
  }

  if (json?.errors?.length) {
    const first = json.errors[0];
    // The stored login was rejected (usually expired): log out so the app can ask to log in again.
    if (first.extensions?.code === 'UNAUTHENTICATED' && token === undefined && authToken) {
      notifySessionExpired();
    }
    throw new GraphQLRequestError(first.message, first.extensions?.code);
  }
  if (!res.ok) {
    throw new Error(`GraphQL request failed (${res.status})`);
  }
  return (json?.data ?? null) as T;
}

/** Object-argument variant kept for modules that call `graphqlRequest({ query, variables })`. */
export const graphqlRequest = <T = unknown>({
  query,
  variables,
}: {
  query: string;
  variables?: Record<string, unknown>;
}): Promise<T> => gqlRequest<T>(query, variables);
