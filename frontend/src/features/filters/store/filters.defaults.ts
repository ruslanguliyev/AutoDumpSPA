import type {
  DomainFilters,
  FilterDomain,
  FiltersByDomain,
} from '../types/filters.types';

export const FILTER_DEFAULTS: FiltersByDomain = {
  cars: {
    vehicleType: 'car',
    brand: '',
    model: '',
    price: '',
    priceFrom: null,
    priceTo: null,
    currency: 'EUR',
    isCredit: false,
    isBarter: false,
    isUrgent: false,
    belowMarket: false,
    condition: 'all',
    registration: '',
    region: 'europe',
    city: '',
    yearFrom: null,
    yearTo: null,
    color: null,
    fuel: [],
    transmission: [],
    engineVolumeFrom: null,
    engineVolumeTo: null,
    powerFrom: null,
    powerTo: null,
    mileageFrom: null,
    mileageTo: null,
    ownersCount: null,
    seatsCount: null,
    marketRegion: null,
    hasNoDamage: false,
    isUnpainted: false,
    isAccidentedOnly: false,
    status: 'all',
  },
  rent: {
    availableFrom: '',
    availableTo: '',
    priceFrom: null,
    priceTo: null,
    vehicleClass: '',
    depositTo: null,
    city: '',
  },
  parts: {
    search: '',
    category: '',
    brand: '',
    model: '',
    condition: '',
    priceFrom: '',
    priceTo: '',
    location: '',
    inStockOnly: false,
    sort: '',
  },
  sellers: {
    search: '',
    domain: 'all',
    sellerType: '',
    rating: '',
    listings: 'any',
    city: '',
    verifiedOnly: false,
    sort: 'rating',
  },
  services: {
    city: '',
    radiusKm: '',
    serviceTypes: [],
    serviceCodes: [],
    brands: [],
    categories: [],
    ratingFrom: '',
    priceRange: [],
    verifiedOnly: false,
    openNow: false,
  },
  specialists: {
    brand: '',
    model: '',
    year: '',
    specialization: '',
    city: '',
    minRating: '',
    availableNow: false,
  },
};

export const cloneFilters = (filters: DomainFilters): DomainFilters =>
  Object.fromEntries(
    Object.entries(filters).map(([key, value]) => [
      key,
      Array.isArray(value) ? [...value] : value,
    ])
  );

export const getDefaultFilters = (domain: FilterDomain): DomainFilters =>
  cloneFilters(FILTER_DEFAULTS[domain]);

export const createDefaultFiltersState = (): FiltersByDomain =>
  Object.fromEntries(
    Object.keys(FILTER_DEFAULTS).map((domain) => [
      domain,
      getDefaultFilters(domain as FilterDomain),
    ])
  ) as FiltersByDomain;
