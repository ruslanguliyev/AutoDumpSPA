import { hasPublicSellerPage, normalizeSellerType } from '@/shared/utils/sellerType';
import { gqlRequest } from '@/lib/graphql';
const GET_SELLERS_QUERY = `
query GetSellers {
  sellers {
    id userId type name city phone rating reviewsCount verified phoneVerified listingsCount createdAt
  }
}
`;

const GET_SELLER_QUERY = `
query GetSeller($id: String!) {
  sellerById(id: $id) {
    id userId type name city phone rating reviewsCount viewsCount verified phoneVerified listingsCount createdAt
  }
}
`;

const mapSeller = (row) => ({
  id: row.id,
  userId: row.userId,
  name: row.name,
  city: row.city,
  phone: row.phone ?? null,
  rating: row.rating,
  verified: row.verified,
  phoneVerified: Boolean(row.phoneVerified),
  type: normalizeSellerType(row.type),
  domain: row.type === 'PARTS_DEALER' ? 'parts' : 'cars',
  hasPublicPage: hasPublicSellerPage(row.type),
  listingsCount: row.listingsCount ?? 0,
  logo: null,
  votes: row.reviewsCount ?? 0,
  viewsCount: typeof row.viewsCount === 'number' ? row.viewsCount : null,
  createdAt: row.createdAt,
});

export async function getSellers() {
  try {
    const data = await gqlRequest(GET_SELLERS_QUERY, {});
    const rows = data?.sellers ?? [];
    return rows.map(mapSeller);
  } catch {
    return [];
  }
}

export async function getSellerById(id) {
  const safeId = String(id ?? '').trim();
  if (!safeId) return null;
  try {
    const data = await gqlRequest(GET_SELLER_QUERY, { id: safeId });
    const row = data?.sellerById;
    if (!row) return null;
    return mapSeller(row);
  } catch {
    return null;
  }
}
