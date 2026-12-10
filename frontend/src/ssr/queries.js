/**
 * Query keys and loaders shared by the hooks (browser) and the pages (server).
 * The server fills the query cache with these before rendering, so the HTML
 * already holds the listing; the browser reuses the same cache entries.
 */
import { fetchPartById, fetchParts } from '@/parts/api/parts.api';
import { sanitizeFilters } from '@/parts/utils/filterParts';
import { PARTS_DEFAULT_FILTER } from '@/parts/utils/parts.constants';
import { getSellerById } from '@/sellers/api/sellers.api';
import { getServiceById, getServiceBySlug } from '@/services/api/services.query';
import { specialistsApi } from '@/specialists/api';
import { getAutoById, getAutos, getVehicles } from '@/vehicles/api/vehicles.api';

const clean = (value) => String(value ?? '').trim();

export const autoDetailQuery = (id) => ({
  queryKey: ['auto', clean(id)],
  queryFn: () => getAutoById(clean(id)),
});

export const carsCatalogQuery = () => ({
  queryKey: ['cars', 'catalog'],
  queryFn: getAutos,
});

export const partDetailQuery = (id) => ({
  queryKey: ['part', clean(id)],
  queryFn: () => fetchPartById(clean(id)),
});

/** Every part, for the filter options (brands, models, cities). */
export const partsOptionsQuery = () => {
  const filters = sanitizeFilters({ ...PARTS_DEFAULT_FILTER, limit: 10_000, offset: 0 });
  return { queryKey: ['parts', 'all', filters], queryFn: () => fetchParts(filters) };
};

export const partsListQuery = (normalizedFilters) => ({
  queryKey: ['parts', normalizedFilters],
  queryFn: () => fetchParts(normalizedFilters),
});

export const serviceQuery = (idOrSlug) => {
  const isId = Boolean(idOrSlug) && !idOrSlug.includes('-');
  return {
    queryKey: ['service', idOrSlug],
    queryFn: () => {
      if (!idOrSlug) return null;
      return isId ? getServiceById(idOrSlug) : getServiceBySlug(idOrSlug);
    },
  };
};

export const specialistQuery = (slug) => ({
  queryKey: ['specialist', slug],
  queryFn: () => (slug ? specialistsApi.getSpecialistBySlug(slug) : null),
});

export const sellerQuery = (id) => ({
  queryKey: ['seller', clean(id)],
  queryFn: () => getSellerById(clean(id)),
});

export const sellerVehiclesQuery = (id) => ({
  queryKey: ['seller-vehicles', clean(id)],
  queryFn: () => getVehicles({ sellerId: clean(id), limit: 200 }),
});

export const sellerPartsQuery = (id) => ({
  queryKey: ['seller-parts', clean(id)],
  queryFn: () => fetchParts({ sellerId: clean(id), limit: 200 }),
});
