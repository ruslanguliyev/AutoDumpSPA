import type { MetadataRoute } from 'next';

import { SITE_URL } from '@/ssr/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Account, posting and payment pages, and the API.
      disallow: ['/*/dashboard', '/*/add', '/*/login', '/*/register', '/*/promote/', '/graphql', '/ai/', '/payments/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
