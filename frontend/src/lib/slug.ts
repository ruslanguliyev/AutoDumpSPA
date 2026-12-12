/**
 * Readable listing addresses: /vehicles/bmw-x5-2019-<id>, /parts/brake-pads-<id>.
 * The id (a cuid, which never contains "-") is always the last part, so an
 * address keeps working when the title changes, and old /vehicles/<id> links
 * still open the same listing.
 */

const LATIN: Record<string, string> = {
  ə: 'e', ı: 'i', ş: 's', ç: 'c', ğ: 'g', ö: 'o', ü: 'u', і: 'i',
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

const MAX_SLUG = 60;

export const slugify = (text: string): string => {
  const latin = Array.from(text.toLocaleLowerCase('az'))
    .map((ch) => LATIN[ch] ?? ch)
    .join('')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '');
  const slug = latin.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug.length > MAX_SLUG ? slug.slice(0, MAX_SLUG).replace(/-[^-]*$/, '') : slug;
};

const withSlug = (id: string, words: Array<string | number | null | undefined>): string => {
  const slug = slugify(words.filter((w) => w !== null && w !== undefined && w !== '').join(' '));
  return slug ? `${slug}-${id}` : id;
};

/** The listing id inside "<slug>-<id>" (or a bare id). */
export const idFromSlug = (param: string | null | undefined): string => {
  const value = decodeURIComponent(String(param ?? '').trim());
  const dash = value.lastIndexOf('-');
  return dash >= 0 ? value.slice(dash + 1) : value;
};

type VehicleLike = { id: string | number; brand?: string | null; model?: string | null; year?: number | string | null };
type PartLike = { id: string | number; name?: string | null; title?: string | null; brand?: string | null };

export const vehiclePath = (car: VehicleLike): string =>
  `/vehicles/${withSlug(String(car.id), [car.brand, car.model, car.year])}`;

export const partPath = (part: PartLike): string =>
  `/parts/${withSlug(String(part.id), [part.name ?? part.title])}`;
