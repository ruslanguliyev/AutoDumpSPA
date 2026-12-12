import { NAMESPACES } from './languages';

export type LanguageResources = Record<string, Record<string, unknown>>;

/** All translation namespaces of one language, for server rendering. */
export async function loadLanguageResources(lang: string): Promise<LanguageResources> {
  const entries = await Promise.all(
    NAMESPACES.map(async (ns) => {
      const mod = await import(`./locales/${lang}/${ns}.json`).catch(() => null);
      return [ns, (mod?.default ?? mod ?? {}) as Record<string, unknown>] as const;
    }),
  );
  return Object.fromEntries(entries);
}
