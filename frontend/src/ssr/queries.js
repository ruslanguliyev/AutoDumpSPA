/**
 * Query keys and loaders shared by the hooks (browser) and the pages (server).
 * The server fills the query cache with these before rendering, so the HTML
 * already holds the listing; the browser reuses the same cache entries.
 */
import { fetchPartById, fetchParts } from '@/parts/api/parts.api';
import { sanitizeFilters } from '@/parts/utils/filterParts';
import { PARTS_DEFAULT_FILTER } from '@/parts/utils/parts.constants';
import { getSellerById } from '@/sellers/api/sellers.api';
import { getDefaultFilters } from '@/features/filters/store/filters.defaults';
import { getServiceById, getServiceBySlug, getServices } from '@/services/api/services.query';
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

export const servicesListQuery = (filters) => ({
  queryKey: ['services', filters],
  queryFn: () => getServices(filters),
});

/** Brand chips come from the city's whole catalogue, not the current brand choice. */
export const servicesBrandCatalogQuery = (city) => ({
  queryKey: ['services', 'brand-catalog', city],
  queryFn: () => getServices({ ...getDefaultFilters('services'), city }),
});

const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
const numberOrNull = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Filter-panel values -> the API's SpecialistsFiltersInput. */
export const normalizeSpecialistsFilters = (filters) => ({
  brand: text(filters.brand) || null,
  model: null,
  year: null,
  specialization: text(filters.specialization) || null,
  city: text(filters.city) || null,
  minRating: numberOrNull(filters.minRating),
});

/** Same filters, same key: drops empty values and sorts the rest. */
const stableSpecialistsKey = (filters) => {
  const entries = Object.entries(filters)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  return entries.length > 0 ? Object.fromEntries(entries) : null;
};

export const specialistsListQuery = (normalizedFilters) => ({
  queryKey: ['specialists', stableSpecialistsKey(normalizedFilters)],
  queryFn: () => specialistsApi.getSpecialists(normalizedFilters),
});

/** Home page: the best-rated of the first 50 parts. */
export const homeRecommendedPartsQuery = () => ({
  queryKey: ['parts', 'recommended'],
  queryFn: () => fetchParts({ ...PARTS_DEFAULT_FILTER, limit: 50 }),
});

/** Home page: the newest vehicles. */
export const homeFeaturedAutosQuery = () => ({
  queryKey: ['autos', 'featured'],
  queryFn: getAutos,
});
