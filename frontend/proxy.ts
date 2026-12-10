import { NextResponse, type NextRequest } from 'next/server';

const LANGUAGES = ['az', 'ru', 'en'];
const DEFAULT_LANGUAGE = 'az';

/**
 * Every page lives under /az, /ru or /en. A path without a language
 * ("/", "/cars?x=1") redirects to the visitor's saved language, else AZ.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split('/')[1];
  if (LANGUAGES.includes(first)) return NextResponse.next();

  const saved = request.cookies.get('lang')?.value;
  const lang = saved && LANGUAGES.includes(saved) ? saved : DEFAULT_LANGUAGE;
  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname === '/' ? '' : pathname}`;
  url.search = search;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip Next internals, API traffic and files with an extension (icons, images).
  matcher: ['/((?!_next|graphql|uploads|socket\\.io|ai/|payments/|.*\\.[^/]+$).*)'],
};
