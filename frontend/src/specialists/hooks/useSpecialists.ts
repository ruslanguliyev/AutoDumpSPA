import { useMemo } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';

import { specialistsApi } from '@/specialists/api';
import { useFilters } from '@/features/filters/store/useFiltersStore';
import type { SpecialistsFiltersInput } from '@/specialists/api/specialists.types';
import type { SpecialistDetail, SpecialistProfile } from '@/specialists/types/specialist.types';
import type { DomainFilters } from '@/features/filters/types/filters.types';
import { normalizeSpecialistsFilters, specialistQuery, specialistsListQuery } from '@/ssr/queries';

const SPECIALISTS_BY_IDS_QUERY_KEY = 'specialists-by-ids';


const toString = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  return String(value).trim();
};

const normalizeText = (value: unknown) => toString(value).toLowerCase();


const applyListFilters = (
  list: SpecialistProfile[],
  filters: DomainFilters,
  vehiclesFilterSupported: boolean
): SpecialistProfile[] => {
  let result = list;
  const brand = normalizeText(filters.brand);
  if (vehiclesFilterSupported && brand) {
    result = result.filter((specialist) =>
      specialist.supportedVehicles?.some((vehicle) =>
        normalizeText(vehicle.brand).includes(brand)
      )
    );
  }
  if (filters.availableNow) {
    result = result.filter((specialist) => specialist.available === true);
  }
  return result;
};


export const useSpecialistsQuery = (
  filters: SpecialistsFiltersInput,
  options: { enabled?: boolean } = {}
) => {
  const query = useQuery({
    ...specialistsListQuery(filters),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    ...options,
  });

  const base = (query.data ?? []) as SpecialistProfile[];

  return {
    specialists: base,
    isLoading: query.isLoading || query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
};

type UseSpecialistsOptions = {
  vehiclesFilterSupported?: boolean;
};

export const useSpecialists = (options: UseSpecialistsOptions = {}) => {
  const { vehiclesFilterSupported = false } = options;
  const filters = useFilters('specialists');
  const normalizedFilters = useMemo(
    () => normalizeSpecialistsFilters(filters) as SpecialistsFiltersInput,
    [filters]
  );
  const query = useSpecialistsQuery(normalizedFilters);

  const specialists = useMemo(
    () => applyListFilters(query.specialists, filters, vehiclesFilterSupported),
    [query.specialists, filters, vehiclesFilterSupported]
  );

  return {
    ...query,
    specialists,
    filters,
  };
};

export const useSpecialistBySlug = (slug?: string) => {
  const query = useQuery({
    ...specialistQuery(slug),
    enabled: Boolean(slug),
    staleTime: 30_000,
  });

  return {
    specialist: (query.data ?? null) as SpecialistDetail | null,
    isLoading: query.isLoading || query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
};

export const useSpecialistsByIds = (
  ids: string[],
  options: { enabled?: boolean } = {}
) => {
  const normalizedIds = useMemo(
    () =>
      Array.from(
        new Set((ids ?? []).map((id) => String(id).trim()).filter(Boolean))
      ).sort(),
    [ids]
  );

  const query = useQuery({
    queryKey: [SPECIALISTS_BY_IDS_QUERY_KEY, normalizedIds],
    queryFn: () => specialistsApi.getSpecialistsByIds(normalizedIds),
    enabled: normalizedIds.length > 0 && (options.enabled ?? true),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

  return {
    specialists: (query.data ?? []) as SpecialistProfile[],
    isLoading: query.isLoading || query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
};
