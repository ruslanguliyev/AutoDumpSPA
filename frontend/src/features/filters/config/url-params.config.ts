import type { FiltersUrlSyncConfig } from '../hooks/useFiltersUrlSync';
import type { FilterDomain, FilterValue } from '../types/filters.types';
import {
  CATEGORY_SLUG_TO_VALUE,
  CATEGORY_VALUE_TO_SLUG,
} from '@/parts/config/categorySlugMap';
import { Specialization } from '@/specialists/types/specialist.types';

const parseCommaSeparated = (value: string): FilterValue =>
  value.split(',').filter(Boolean);

const parseNumberParam = (value: string): FilterValue => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const VALID_SPECIALIZATIONS = new Set(
  Object.values<string>(Specialization as Record<string, string>)
);

const parseSpecialization = (value: string): FilterValue =>
  VALID_SPECIALIZATIONS.has(value) ? value : '';

/** Yes/no switches in the address: `?barter=1`. Anything but 1/true means "off". */
const parseFlag = (value: string): FilterValue => value === '1' || value === 'true';
const serializeFlag = (value: FilterValue): string | null => (value === true ? '1' : null);

const parseCategory = (slug: string): FilterValue =>
  CATEGORY_SLUG_TO_VALUE[slug] ?? '';

const serializeCategory = (value: FilterValue): string | null => {
  if (value === null || value === undefined || value === '') return null;
  const slug = CATEGORY_VALUE_TO_SLUG[String(value)];
  return slug ?? (String(value) || null);
};

export const URL_PARAMS_CONFIG: Record<FilterDomain, FiltersUrlSyncConfig> = {
  rent: {
    paramMap: [
      { param: 'from', key: 'availableFrom' },
      { param: 'to', key: 'availableTo' },
      { param: 'priceFrom', key: 'priceFrom' },
      { param: 'priceTo', key: 'priceTo' },
      { param: 'class', key: 'vehicleClass' },
      { param: 'depositTo', key: 'depositTo' },
      { param: 'city', key: 'city' },
    ],
  },

  cars: {
    paramMap: [
      { param: 'type', key: 'vehicleType' },
      { param: 'brand', key: 'brand' },
      { param: 'model', key: 'model' },
      { param: 'priceFrom', key: 'priceFrom', parse: parseNumberParam },
      { param: 'priceTo', key: 'priceTo', parse: parseNumberParam },
      { param: 'yearFrom', key: 'yearFrom', parse: parseNumberParam },
      { param: 'yearTo', key: 'yearTo', parse: parseNumberParam },
      { param: 'city', key: 'city' },
      { param: 'condition', key: 'condition' },
      { param: 'fuel', key: 'fuel', parse: parseCommaSeparated },
      { param: 'transmission', key: 'transmission', parse: parseCommaSeparated },
      { param: 'barter', key: 'isBarter', parse: parseFlag, serialize: serializeFlag },
      { param: 'urgent', key: 'isUrgent', parse: parseFlag, serialize: serializeFlag },
      { param: 'belowMarket', key: 'belowMarket', parse: parseFlag, serialize: serializeFlag },
    ],
  },

  specialists: {
    paramMap: [
      { param: 'brand', key: 'brand' },
      { param: 'specialization', key: 'specialization', parse: parseSpecialization },
      { param: 'city', key: 'city' },
      { param: 'minRating', key: 'minRating' },
    ],
  },

  parts: {
    paramMap: [
      { param: 'q', key: 'search' },
      {
        param: 'category',
        key: 'category',
        parse: parseCategory,
        serialize: serializeCategory,
      },
      { param: 'brand', key: 'brand' },
      { param: 'model', key: 'model' },
      { param: 'condition', key: 'condition' },
      { param: 'priceFrom', key: 'priceFrom' },
      { param: 'priceTo', key: 'priceTo' },
      { param: 'location', key: 'location' },
      { param: 'sort', key: 'sort' },
    ],
  },

  sellers: {
    paramMap: [
      { param: 'q', key: 'search' },
      { param: 'domain', key: 'domain' },
      { param: 'type', key: 'sellerType' },
      { param: 'rating', key: 'rating' },
      { param: 'listings', key: 'listings' },
      { param: 'city', key: 'city' },
      { param: 'verified', key: 'verifiedOnly', parse: (v) => v === 'true' },
      { param: 'sort', key: 'sort' },
    ],
  },

  services: {
    paramMap: [
      { param: 'city', key: 'city' },
      { param: 'radius', key: 'radiusKm' },
      { param: 'types', key: 'serviceTypes', parse: parseCommaSeparated },
      { param: 'codes', key: 'serviceCodes', parse: parseCommaSeparated },
      { param: 'brands', key: 'brands', parse: parseCommaSeparated },
      { param: 'categories', key: 'categories', parse: parseCommaSeparated },
      { param: 'ratingFrom', key: 'ratingFrom' },
      { param: 'verified', key: 'verifiedOnly', parse: (v) => v === 'true' },
      { param: 'openNow', key: 'openNow', parse: (v) => v === 'true' },
    ],
  },
};

export const getUrlParamsConfig = (domain: FilterDomain): FiltersUrlSyncConfig =>
  URL_PARAMS_CONFIG[domain];
