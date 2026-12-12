/**
 * Sitemaps: /sitemap.xml is an index of /sitemaps/<kind>-<n>.xml files.
 * Every URL is listed once per language with hreflang alternates, and a file
 * holds at most CHUNK items (CHUNK × 3 languages stays under Google's 50 000).
 */
import { partPath, vehiclePath } from '@/lib/slug';
import { gqlRequest } from '@/lib/graphql';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '@/i18n/languages';
import { normalizeSellerType } from '@/shared/utils/sellerType';
import { SITE_URL } from '@/ssr/seo';

export const CHUNK = 15_000;
const PAGE = 1_000;

export type SitemapKind = 'pages' | 'vehicles' | 'parts' | 'services' | 'specialists' | 'sellers';
export const SITEMAP_KINDS: SitemapKind[] = ['pages', 'vehicles', 'parts', 'services', 'specialists', 'sellers'];

type Entry = { path: string; lastModified?: string | null };

const STATIC_PATHS = ['/', '/cars', '/rent', '/parts', '/services', '/specialists', '/sellers', '/about'];

/** Walks a limit/offset list until it runs out (or reaches `max`). */
async function paged<T>(load: (limit: number, offset: number) => Promise<T[]>, offset: number, max: number): Promise<T[]> {
  const out: T[] = [];
  while (out.length < max) {
    const batch = await load(Math.min(PAGE, max - out.length), offset + out.length);
    out.push(...batch);
    if (batch.length < PAGE) break;
  }
  return out;
}

const loadVehicles = (limit: number, offset: number) =>
  gqlRequest<{ vehicles: { items: Array<{ id: string; brand?: string; model?: string; year?: number; bumpedAt?: string | null }> } }>(
    'query($f: VehiclesFilterInput){ vehicles(filter: $f){ items { id brand model year bumpedAt } } }',
    { f: { limit, offset } },
    null,
  ).then((d) => d?.vehicles?.items ?? []);

const loadParts = (limit: number, offset: number) =>
  gqlRequest<{ parts: { items: Array<{ id: string; name?: string; bumpedAt?: string | null }> } }>(
    'query($f: PartsFilterInput){ parts(filter: $f){ items { id name bumpedAt } } }',
    { f: { limit, offset } },
    null,
  ).then((d) => d?.parts?.items ?? []);

async function countOf(kind: SitemapKind): Promise<number> {
  switch (kind) {
    case 'pages':
      return STATIC_PATHS.length;
    case 'vehicles': {
      const d = await gqlRequest<{ vehicles: { total: number } }>('{ vehicles(filter: { limit: 1 }) { total } }', {}, null);
      return d?.vehicles?.total ?? 0;
    }
    case 'parts': {
      const d = await gqlRequest<{ parts: { total: number } }>('{ parts(filter: { limit: 1 }) { total } }', {}, null);
      return d?.parts?.total ?? 0;
    }
    default:
      return (await entriesOf(kind, 0)).length;
  }
}

/** The URLs of one sitemap file. */
export async function entriesOf(kind: SitemapKind, chunk: number): Promise<Entry[]> {
  const offset = chunk * CHUNK;
  switch (kind) {
    case 'pages':
      return chunk === 0 ? STATIC_PATHS.map((path) => ({ path })) : [];
    case 'vehicles':
      return (await paged(loadVehicles, offset, CHUNK)).map((v) => ({ path: vehiclePath(v), lastModified: v.bumpedAt }));
    case 'parts':
      return (await paged(loadParts, offset, CHUNK)).map((p) => ({ path: partPath(p), lastModified: p.bumpedAt }));
    case 'services': {
      const d = await gqlRequest<{ serviceCenters: Array<{ id: string; slug?: string | null; updatedAt?: string }> }>(
        '{ serviceCenters { id slug updatedAt } }',
        {},
        null,
      );
      return (d?.serviceCenters ?? [])
        .slice(offset, offset + CHUNK)
        .map((s) => ({ path: `/services/${s.slug || s.id}`, lastModified: s.updatedAt }));
    }
    case 'specialists': {
      const d = await gqlRequest<{ specialists: Array<{ slug: string; updatedAt?: string }> }>(
        '{ specialists { slug updatedAt } }',
        {},
        null,
      );
      return (d?.specialists ?? [])
        .slice(offset, offset + CHUNK)
        .map((s) => ({ path: `/specialists/${s.slug}`, lastModified: s.updatedAt }));
    }
    case 'sellers': {
      const d = await gqlRequest<{ sellers: Array<{ id: string; type?: string; updatedAt?: string }> }>(
        '{ sellers { id type updatedAt } }',
        {},
        null,
      );
      // Private sellers have no public page.
      return (d?.sellers ?? [])
        .filter((s) => ['dealer', 'parts'].includes(normalizeSellerType(s.type) ?? ''))
        .slice(offset, offset + CHUNK)
        .map((s) => ({ path: `/sellers/${s.id}`, lastModified: s.updatedAt }));
    }
  }
}

/** File names for the index, e.g. ["pages-0.xml", "vehicles-0.xml", …]. */
export async function sitemapFiles(): Promise<string[]> {
  const counts = await Promise.all(SITEMAP_KINDS.map((kind) => countOf(kind).catch(() => 0)));
  return SITEMAP_KINDS.flatMap((kind, i) => {
    const chunks = Math.max(1, Math.ceil(counts[i] / CHUNK));
    return Array.from({ length: chunks }, (_, n) => `${kind}-${n}.xml`);
  });
}

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const urlFor = (lang: string, path: string) => `${SITE_URL}/${lang}${path === '/' ? '' : path}`;

export function urlsetXml(entries: Entry[]): string {
  const rows = entries.flatMap((entry) => {
    const links = [
      ...SUPPORTED_LANGUAGES.map(
        (code) => `<xhtml:link rel="alternate" hreflang="${code}" href="${escapeXml(urlFor(code, entry.path))}"/>`,
      ),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(urlFor(DEFAULT_LANGUAGE, entry.path))}"/>`,
    ].join('');
    const lastmod = entry.lastModified ? `<lastmod>${new Date(entry.lastModified).toISOString()}</lastmod>` : '';
    return SUPPORTED_LANGUAGES.map(
      (lang) => `<url><loc>${escapeXml(urlFor(lang, entry.path))}</loc>${lastmod}${links}</url>`,
    );
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join('\n')}\n</urlset>\n`;
}

export function indexXml(files: string[]): string {
  const rows = files.map((file) => `<sitemap><loc>${escapeXml(`${SITE_URL}/sitemaps/${file}`)}</loc></sitemap>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</sitemapindex>\n`;
}

export const xmlResponse = (body: string, status = 200) =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      // Fresh enough for crawlers without asking the backend on every hit.
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
