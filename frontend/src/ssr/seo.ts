/**
 * Server-side SEO helpers: page metadata (title, description, canonical,
 * hreflang, Open Graph) and Schema.org JSON-LD. Used by app/[lang] pages.
 */
import type { Metadata } from 'next';

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '@/i18n/languages';
import { formatKm, formatPrice, intlLocale } from '@/lib/format';

export const APP_NAME = 'AutoBaz';

/**
 * Public origin of the site, without a trailing slash. Read on the server at run
 * time: PUBLIC_WEB_URL is the same variable the backend uses for payment links.
 */
export const SITE_URL = (process.env.PUBLIC_WEB_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://azavto.az').replace(
  /\/+$/,
  '',
);

const OG_LOCALES: Record<string, string> = { az: 'az_AZ', ru: 'ru_RU', en: 'en_US' };

type SeoStrings = Record<string, { title?: string; description?: string } | string>;

const seoCache = new Map<string, SeoStrings>();

/** The language's SEO texts (src/i18n/locales/<lang>/seo.json). */
export async function seoStrings(lang: string): Promise<SeoStrings> {
  const cached = seoCache.get(lang);
  if (cached) return cached;
  const mod = await import(`@/i18n/locales/${lang}/seo.json`);
  const strings = (mod.default ?? mod) as SeoStrings;
  seoCache.set(lang, strings);
  return strings;
}

/**
 * Fills "{{name}}" placeholders. The template is read as segments split by
 * ", " and ". "; a segment whose value is missing is dropped with its separator,
 * so "{{year}}, {{mileage}}." never leaves a dangling comma.
 */
export const fill = (template: string, values: Record<string, string | number | null | undefined>): string => {
  const parts = template.split(/(, |\. )/);
  let out = '';
  for (let i = 0; i < parts.length; i += 2) {
    const segment = parts[i];
    const separator = i > 0 ? parts[i - 1] : '';
    const keys = [...segment.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
    if (keys.some((key) => values[key] == null || values[key] === '')) continue;
    const text = segment.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key]));
    if (!text.trim()) continue;
    out += out ? `${separator}${text}` : text;
  }
  return out.trim();
};

/** "Page — AutoBaz", as the browser tab shows it. */
export const pageTitle = (title?: string | null): string => (title?.trim() ? `${title.trim()} — ${APP_NAME}` : APP_NAME);

const clip = (text: string, max = 160): string => {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};

/** Absolute URL for a path on this site ("/az/cars" -> "https://azavto.az/az/cars"). */
export const absoluteUrl = (path: string): string => {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

/** Canonical URL plus hreflang alternates for a path without the language prefix. */
export const alternatesFor = (lang: string, path: string): Metadata['alternates'] => {
  const suffix = path === '/' ? '' : path;
  const languages: Record<string, string> = {};
  for (const code of SUPPORTED_LANGUAGES) languages[code] = `/${code}${suffix}`;
  languages['x-default'] = `/${DEFAULT_LANGUAGE}${suffix}`;
  return { canonical: `/${lang}${suffix}`, languages };
};

type PageMetaInput = {
  lang: string;
  /** Path without the language prefix, e.g. "/vehicles/123". */
  path: string;
  title?: string | null;
  description?: string | null;
  images?: Array<string | null | undefined>;
  type?: 'website' | 'article';
  noindex?: boolean;
};

/** Metadata for one page in one language. */
export function pageMetadata({ lang, path, title, description, images = [], type = 'website', noindex }: PageMetaInput): Metadata {
  const fullTitle = pageTitle(title);
  const desc = description ? clip(description) : undefined;
  const ogImages = images.filter((src): src is string => Boolean(src)).slice(0, 4).map((src) => absoluteUrl(src));
  return {
    title: { absolute: fullTitle },
    description: desc,
    alternates: alternatesFor(lang, path),
    openGraph: {
      type,
      siteName: APP_NAME,
      title: fullTitle,
      description: desc,
      url: `/${lang}${path === '/' ? '' : path}`,
      locale: OG_LOCALES[lang] ?? OG_LOCALES.az,
      alternateLocale: SUPPORTED_LANGUAGES.filter((code) => code !== lang).map((code) => OG_LOCALES[code]),
      ...(ogImages.length ? { images: ogImages } : {}),
    },
    twitter: {
      card: ogImages.length ? 'summary_large_image' : 'summary',
      title: fullTitle,
      description: desc,
      ...(ogImages.length ? { images: ogImages } : {}),
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Metadata for a section page (catalogue, about) from seo.json. */
export async function sectionMetadata(lang: string, key: string, path: string): Promise<Metadata> {
  const strings = await seoStrings(lang);
  const entry = strings[key] as { title?: string; description?: string } | undefined;
  return pageMetadata({ lang, path, title: entry?.title, description: entry?.description });
}

/** Pages that only make sense for one visitor: kept out of search results. */
export const privateMetadata = (title?: string): Metadata => ({
  ...(title ? { title: { absolute: pageTitle(title) } } : {}),
  robots: { index: false, follow: false },
});

export const priceText = (value: number | null | undefined, currency: string | null | undefined, lang: string) =>
  value ? formatPrice(value, currency || 'AZN', intlLocale(lang)) : null;

export const kmText = (value: number | null | undefined, lang: string) =>
  value != null ? formatKm(value, intlLocale(lang)) : null;

/* ---- Schema.org ------------------------------------------------------- */

type JsonLd = Record<string, unknown>;

export const breadcrumbLd = (items: Array<{ name: string; path: string }>): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path),
  })),
});

export const offerLd = (price: number | null | undefined, currency: string | null | undefined, url: string): JsonLd | undefined =>
  price
    ? {
        '@type': 'Offer',
        price: String(price),
        priceCurrency: currency || 'AZN',
        availability: 'https://schema.org/InStock',
        url: absoluteUrl(url),
        areaServed: { '@type': 'Country', name: 'Azerbaijan' },
      }
    : undefined;

export const ratingLd = (rating: number | null | undefined, count: number | null | undefined): JsonLd | undefined =>
  rating && count ? { '@type': 'AggregateRating', ratingValue: rating, reviewCount: count, bestRating: 5 } : undefined;

export const addressLd = (city?: string | null, street?: string | null): JsonLd | undefined =>
  city || street
    ? { '@type': 'PostalAddress', addressLocality: city ?? undefined, streetAddress: street ?? undefined, addressCountry: 'AZ' }
    : undefined;

export const siteLd = (lang: string): JsonLd[] => [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: APP_NAME,
    url: SITE_URL,
    logo: absoluteUrl('/favicon.svg'),
    areaServed: 'AZ',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: APP_NAME,
    url: absoluteUrl(`/${lang}`),
    inLanguage: lang,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: absoluteUrl(`/${lang}/parts?q={search_term_string}`) },
      'query-input': 'required name=search_term_string',
    },
  },
];
