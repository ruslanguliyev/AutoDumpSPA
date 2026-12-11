import { entriesOf, SITEMAP_KINDS, type SitemapKind, urlsetXml, xmlResponse } from '@/ssr/sitemap';

export const dynamic = 'force-dynamic';

/** One sitemap file, e.g. /sitemaps/vehicles-0.xml. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const match = /^([a-z]+)-(\d+)\.xml$/.exec(file);
  const kind = match?.[1] as SitemapKind | undefined;
  if (!match || !kind || !SITEMAP_KINDS.includes(kind)) return new Response('Not found', { status: 404 });
  try {
    return xmlResponse(urlsetXml(await entriesOf(kind, Number(match[2]))));
  } catch {
    return new Response('Sitemap temporarily unavailable', { status: 503, headers: { 'Retry-After': '600' } });
  }
}
