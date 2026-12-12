import { getUrlParamsConfig } from '../config/url-params.config';
import { getDefaultFilters } from '../store/filters.defaults';
import type { UrlParamMapping } from '../hooks/useFiltersUrlSync';
import type { DomainFilters, FilterDomain, FilterValue } from '../types/filters.types';

const defaultParse = (value: string): FilterValue => value;

/** Defaults plus whatever the URL sets. Pure, so the server can use it too. */
export const buildFiltersFromParams = (
  params: URLSearchParams,
  defaults: DomainFilters,
  paramMap: UrlParamMapping[]
): DomainFilters => {
  const next: DomainFilters = { ...defaults };

  paramMap.forEach(({ param, key, parse = defaultParse }) => {
    const value = params.get(param);
    if (value !== null && value !== '') {
      next[key] = parse(value);
    }
  });

  return next;
};

type PageSearchParams = Record<string, string | string[] | undefined>;

/** A page's searchParams (as Next passes them) -> the filters of one catalogue. */
export const filtersFromSearchParams = (
  domain: FilterDomain,
  searchParams: PageSearchParams | undefined
): DomainFilters => {
  const params = new URLSearchParams();
  Object.entries(searchParams ?? {}).forEach(([key, value]) => {
    const first = Array.isArray(value) ? value[0] : value;
    if (typeof first === 'string') params.set(key, first);
  });
  return buildFiltersFromParams(params, getDefaultFilters(domain), getUrlParamsConfig(domain).paramMap);
};
