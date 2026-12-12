'use client';

/**
 * Thin react-router-compatible layer over the Next.js App Router.
 *
 * The app was written against react-router-dom. Instead of rewriting every
 * component, they import Link, useNavigate, useParams, useLocation,
 * useSearchParams, Navigate, NavLink and Outlet from here, and these map onto
 * next/link and next/navigation.
 *
 * Paths without a language prefix ("/login", "/cars?x=1") get the current
 * language added, the way the old /:lang routes resolved them.
 */
import NextLink from 'next/link';
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams,
} from 'next/navigation';
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '@/i18n/config';

type PathObject = { pathname?: string; search?: string; hash?: string };
export type To = string | PathObject;

type NavigateOptions = { replace?: boolean; state?: unknown; preventScrollReset?: boolean };

// History state ("state" on Link / navigate) does not exist in Next. The only use
// here is the login redirect target, so it is kept in memory for the next page.
let pendingState: unknown = null;

const isLang = (value: string | undefined): boolean =>
  Boolean(value) && (SUPPORTED_LANGUAGES as string[]).includes(value as string);

const toString = (to: To): string => {
  if (typeof to === 'string') return to;
  return `${to.pathname ?? ''}${to.search ?? ''}${to.hash ?? ''}`;
};

/** Adds the current language to an absolute path that has none. */
export const localizePath = (to: To, lang: string): string => {
  const href = toString(to);
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  const first = href.split(/[/?#]/)[1];
  if (isLang(first)) return href;
  const rest = href === '/' ? '' : href;
  if (rest.startsWith('?') || rest.startsWith('#')) return `/${lang}${rest}`;
  return `/${lang}${rest}`;
};

const useCurrentLang = (): string => {
  const params = useNextParams();
  const lang = params?.lang;
  return typeof lang === 'string' && isLang(lang) ? lang : DEFAULT_LANGUAGE;
};

/** Resolves a react-router style relative path ("vehicles", "../x") against the current one. */
const resolveRelative = (href: string, pathname: string): string => {
  if (href.startsWith('/') || /^[a-z]+:/i.test(href) || href.startsWith('?') || href.startsWith('#')) {
    if (href.startsWith('?') || href.startsWith('#')) return `${pathname}${href}`;
    return href;
  }
  const base = pathname.split('/').filter(Boolean);
  for (const part of href.split('/')) {
    if (part === '..') base.pop();
    else if (part && part !== '.') base.push(part);
  }
  return `/${base.join('/')}`;
};

const useHref = (to: To): string => {
  const lang = useCurrentLang();
  const pathname = usePathname() ?? '/';
  return localizePath(resolveRelative(toString(to), pathname), lang);
};

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: To;
  replace?: boolean;
  state?: unknown;
  prefetch?: boolean;
  preventScrollReset?: boolean;
  reloadDocument?: boolean;
};

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { to, replace, state, prefetch, preventScrollReset, reloadDocument, onClick, ...rest },
  ref,
) {
  const href = useHref(to);
  if (reloadDocument) return <a ref={ref} href={href} onClick={onClick} {...rest} />;
  return (
    <NextLink
      ref={ref}
      href={href}
      replace={replace}
      scroll={!preventScrollReset}
      prefetch={prefetch ?? false}
      onClick={(event) => {
        if (state !== undefined) pendingState = state;
        onClick?.(event);
      }}
      {...rest}
    />
  );
});

type NavLinkRenderProps = { isActive: boolean; isPending: boolean };

type NavLinkProps = Omit<LinkProps, 'className' | 'style' | 'children'> & {
  end?: boolean;
  className?: string | ((props: NavLinkRenderProps) => string | undefined);
  style?: CSSProperties | ((props: NavLinkRenderProps) => CSSProperties | undefined);
  children?: ReactNode | ((props: NavLinkRenderProps) => ReactNode);
};

export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(function NavLink(
  { to, end, className, style, children, ...rest },
  ref,
) {
  const href = useHref(to);
  const pathname = usePathname() ?? '/';
  const target = href.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const current = pathname.replace(/\/+$/, '') || '/';
  const isActive = end ? current === target : current === target || current.startsWith(`${target}/`);
  const props = { isActive, isPending: false };
  return (
    <Link
      ref={ref}
      to={href}
      aria-current={isActive ? 'page' : undefined}
      className={typeof className === 'function' ? className(props) : className}
      style={typeof style === 'function' ? style(props) : style}
      {...rest}
    >
      {typeof children === 'function' ? children(props) : children}
    </Link>
  );
});

export type NavigateFunction = (to: To | number, options?: NavigateOptions) => void;

export const useNavigate = (): NavigateFunction => {
  const router = useRouter();
  const lang = useCurrentLang();
  const pathname = usePathname() ?? '/';
  return useCallback<NavigateFunction>(
    (to, options) => {
      if (typeof to === 'number') {
        if (to < 0) router.back();
        else router.forward();
        return;
      }
      pendingState = options?.state ?? null;
      const href = localizePath(resolveRelative(toString(to), pathname), lang);
      const scroll = !options?.preventScrollReset;
      if (options?.replace) router.replace(href, { scroll });
      else router.push(href, { scroll });
    },
    [router, lang, pathname],
  );
};

export const Navigate = ({ to, replace, state }: { to: To; replace?: boolean; state?: unknown }) => {
  const navigate = useNavigate();
  const href = toString(to);
  useEffect(() => {
    navigate(href, { replace, state });
    // Navigate once per target.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href]);
  return null;
};

type LocationState = { from?: { pathname?: string; search?: string } } | null;

export type Location = {
  pathname: string;
  search: string;
  hash: string;
  state: LocationState;
  key: string;
};

/*
 * The query string for useLocation. Next's useSearchParams makes a page
 * impossible to build ahead of time (ISR), and layout parts such as the header
 * call useLocation on every page. So the query string is copied here by
 * <SearchParamsBridge> (inside a Suspense boundary) after the first render,
 * and the server and the first browser render both see "".
 */
let currentSearch = '';
const searchListeners = new Set<() => void>();
const subscribeSearch = (listener: () => void) => {
  searchListeners.add(listener);
  return () => searchListeners.delete(listener);
};
const getSearch = () => currentSearch;
const getServerSearch = () => '';

export const SearchParamsBridge = () => {
  const query = useNextSearchParams()?.toString() ?? '';
  useEffect(() => {
    if (query === currentSearch) return;
    currentSearch = query;
    searchListeners.forEach((listener) => listener());
  }, [query]);
  return null;
};

export const useLocation = (): Location => {
  const pathname = usePathname() ?? '/';
  const query = useSyncExternalStore(subscribeSearch, getSearch, getServerSearch);
  return useMemo(
    () => ({
      pathname,
      search: query ? `?${query}` : '',
      hash: '',
      state: pendingState as LocationState,
      key: `${pathname}?${query}`,
    }),
    [pathname, query],
  );
};

export const useParams = <T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T => {
  const params = useNextParams();
  return useMemo(() => {
    const out: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(params ?? {})) {
      out[key] = Array.isArray(value) ? value.join('/') : value;
    }
    return out as T;
  }, [params]);
};

type SearchParamsInit =
  | URLSearchParams
  | string
  | Record<string, string | string[]>
  | [string, string][];

const toSearchParams = (init: SearchParamsInit): URLSearchParams => {
  if (init instanceof URLSearchParams) return new URLSearchParams(init);
  if (typeof init === 'string' || Array.isArray(init)) return new URLSearchParams(init);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(init)) {
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else params.set(key, value);
  }
  return params;
};

export type SetURLSearchParams = (
  next: SearchParamsInit | ((prev: URLSearchParams) => SearchParamsInit),
  options?: NavigateOptions,
) => void;

export const useSearchParams = (): [URLSearchParams, SetURLSearchParams] => {
  const nextParams = useNextSearchParams();
  const pathname = usePathname() ?? '/';
  const query = nextParams?.toString() ?? '';
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const setParams = useCallback<SetURLSearchParams>(
    (next, options) => {
      const resolved = toSearchParams(
        typeof next === 'function' ? next(new URLSearchParams(window.location.search)) : next,
      );
      const qs = resolved.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      // The History API keeps Next's useSearchParams in sync without asking the
      // server to render the page again: filter changes stay instant and
      // don't refetch the list on the server.
      if (options?.replace) window.history.replaceState(null, '', href);
      else window.history.pushState(null, '', href);
    },
    [pathname],
  );
  return [params, setParams];
};

/* ---- Outlet: layouts render the matched page through context ---------- */

const OutletContext = createContext<ReactNode>(null);

export const OutletProvider = ({ children, outlet }: { children: ReactNode; outlet: ReactNode }) => (
  <OutletContext.Provider value={outlet}>{children}</OutletContext.Provider>
);

export const Outlet = () => <>{useContext(OutletContext)}</>;
