import { indexXml, sitemapFiles, xmlResponse } from '@/ssr/sitemap';

export const dynamic = 'force-dynamic';

/** Sitemap index: one file per kind of page, split into parts when large. */
export async function GET() {
  return xmlResponse(indexXml(await sitemapFiles()));
}
