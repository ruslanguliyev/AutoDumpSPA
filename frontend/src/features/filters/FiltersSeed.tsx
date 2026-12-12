'use client';

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';

import { useFiltersStore } from './store/useFiltersStore';
import type { DomainFilters, FilterDomain } from './types/filters.types';

type Seed = { domain: FilterDomain; filters: DomainFilters; applied: boolean };

const SeedContext = createContext<Seed | null>(null);

/**
 * Filters the server read from the URL. Until they are copied into the
 * (browser-wide) filters store, useFilters returns them, so the server HTML and
 * the first browser render show the same filtered list. The store itself is
 * never written on the server, where it would be shared by every request.
 */
export function FiltersSeed({
  domain,
  filters,
  children,
}: {
  domain: FilterDomain;
  filters: DomainFilters;
  children: ReactNode;
}) {
  const [applied, setApplied] = useState(false);

  useLayoutEffect(() => {
    useFiltersStore.getState().setFilters(domain, filters);
    setApplied(true);
    // Only the first URL: later changes come through useFiltersUrlSync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <SeedContext.Provider value={{ domain, filters, applied }}>{children}</SeedContext.Provider>;
}

/** The server's filters for this domain while they are not in the store yet. */
export const useFiltersSeed = (domain: FilterDomain): DomainFilters | null => {
  const seed = useContext(SeedContext);
  return seed && !seed.applied && seed.domain === domain ? seed.filters : null;
};
