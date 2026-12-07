import { gqlRequest } from '@/lib/graphql';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  emptyRental,
  type ListingDraft,
  type ListingPurpose,
  type ListingType,
} from '@/features/addItem/store/useAddItemStore';
import { isVehicleCategoryId } from '@/features/addItem/constants/vehicleCatalog';
import { getPartCategoryKey } from '@/parts/utils/parts.constants';
import {
  isValidEmail,
  isValidVin,
  normalizeVin,
  parseEngineVolume,
  parseOptionalAmount,
  parseOptionalInt,
  parsePower,
  parseStock,
  validateDraft,
} from '@/features/addItem/utils/validateDraft';

const DRAFTS_STORAGE_KEY = 'autodump:add-item-drafts';
export const DRAFT_QUERY_KEY = 'add-item-draft';

const getToken = () =>
  typeof window === 'undefined' ? null : window.localStorage.getItem('autobaz-token');

const CREATE_LISTING = `
mutation CreateListing($input: CreateListingInput!) {
  createListing(input: $input) {
    id
    title
    description
    price
  }
}
`;

const CREATE_VEHICLE = `
mutation CreateVehicle($listingId: String!, $input: CreateVehicleInput!) {
  createVehicle(listingId: $listingId, input: $input) {
    id
  }
}
`;

const CREATE_PART = `
mutation CreatePart($listingId: String!, $input: CreatePartInput!) {
  createPart(listingId: $listingId, input: $input) {
    id
  }
}
`;

const UPDATE_LISTING = `
mutation UpdateListing($id: String!, $input: UpdateListingInput!) {
  updateListing(id: $id, input: $input) {
    id
    title
    description
    price
  }
}
`;

const UPDATE_VEHICLE = `
mutation UpdateVehicle($id: String!, $input: UpdateVehicleInput!) {
  updateVehicle(id: $id, input: $input) {
    id
  }
}
`;

const UPDATE_PART_TRANSLATIONS = `
mutation UpdatePartTranslations($id: String!, $translations: [PartTranslationInput!]!) {
  updatePartTranslations(id: $id, translations: $translations)
}
`;

const UPDATE_TEXT_TRANSLATIONS = `
mutation UpdateTextTranslations($kind: String!, $id: String!, $translations: [TextTranslationInput!]!) {
  updateTextTranslations(kind: $kind, id: $id, translations: $translations)
}
`;

const UPDATE_PART = `
mutation UpdatePart($id: String!, $input: UpdatePartInput!) {
  updatePart(id: $id, input: $input) {
    id
  }
}
`;

type ListingGql = {
  id: string;
  title: string;
  description: string;
  price: number;
};

type IdGql = { id: string };

/** Avoid null description from cached/API shapes — keeps controlled textareas stable. */
const coerceDraftDescription = (draft: ListingDraft): ListingDraft => ({
  ...draft,
  common: {
    ...draft.common,
    description: draft.common.description ?? '',
  },
});

const readDrafts = (): Record<string, ListingDraft> => {
  if (typeof window === 'undefined') return {};
  const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, ListingDraft>;
    if (!parsed) return {};
    return Object.fromEntries(
      Object.entries(parsed).map(([id, d]) => [id, coerceDraftDescription(d)])
    );
  } catch (error) {
    console.error('Failed to parse drafts cache', error);
    return {};
  }
};

const writeDrafts = (drafts: Record<string, ListingDraft>) => {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
};

/** Store (or replace) a draft in the local cache. */
export const putDraft = (draft: ListingDraft) => {
  writeDrafts({ ...readDrafts(), [draft.id]: draft });
};

const applyPatch = (
  draft: ListingDraft,
  patch: Partial<ListingDraft>
): ListingDraft => {
  const mergedCommon = {
    ...draft.common,
    ...patch.common,
    pricing: {
      ...draft.common.pricing,
      ...patch.common?.pricing,
    },
    description:
      patch.common?.description ?? draft.common.description ?? '',
  };
  return {
    ...draft,
    ...patch,
    common: mergedCommon,
  media: {
    ...draft.media,
    ...patch.media,
    images: patch.media?.images ?? draft.media.images,
  },
  seller: {
    ...draft.seller,
    ...patch.seller,
  },
  vehicle: draft.vehicle
    ? {
        ...draft.vehicle,
        ...patch.vehicle,
      }
    : draft.vehicle,
  part: draft.part
    ? {
        ...draft.part,
        ...patch.part,
      }
    : draft.part,
  };
};

const finalizeStatus = (draft: ListingDraft): ListingDraft => {
  if (draft.status === 'published') return draft;
  const isReady = validateDraft(draft);
  return {
    ...draft,
    status: isReady ? 'ready' : 'draft',
  };
};

/** Main persisted (non-blob) image of a draft, used as the part's single image. */
const partImageUrl = (draft: ListingDraft): string => {
  const usable = draft.media.images.filter((img) => {
    const url = (img.url ?? '').trim();
    return url && !url.startsWith('blob:') && !url.startsWith('data:');
  });
  return (usable.find((img) => img.isMain) ?? usable[0])?.url?.trim() ?? '';
};

const UPDATE_SELLER = `
mutation UpdateSeller($input: UpdateSellerInput!) {
  updateSeller(input: $input) { id phone showPhone }
}
`;

const MY_SELLER_AND_ME = `
query {
  mySeller { id name type city phone showPhone contactEmail }
  me { fullName email }
}
`;

const CREATE_SELLER = `
mutation CreateSeller($input: CreateSellerInput!) {
  createSeller(input: $input) { id name type city phone showPhone }
}
`;

type SellerGql = {
  id: string;
  name: string;
  type: string;
  city: string;
  phone: string | null;
  showPhone: boolean;
  contactEmail?: string | null;
};

/** Last seller contact data pushed to the server, so autosave does not resend it every time. */
let lastSyncedContact = '';

const syncSellerContact = async (draft: ListingDraft) => {
  const phone = draft.seller.phone.trim();
  const email = draft.seller.email.trim();
  const showPhone = draft.seller.showPhone;
  const emailToSave = email && isValidEmail(email) ? email : '';
  // Never clear stored values implicitly: only send what the user has filled in.
  if (!phone && !emailToSave) return;
  const key = JSON.stringify({ phone, emailToSave, showPhone });
  if (key === lastSyncedContact) return;
  await gqlRequest(UPDATE_SELLER, {
    input: {
      ...(phone ? { phone, showPhone } : {}),
      ...(emailToSave ? { contactEmail: emailToSave } : {}),
    },
  });
  lastSyncedContact = key;
};

const SET_RENTAL_TERMS = `
mutation SetRentalTerms($listingId: String!, $input: RentalTermsInput!) {
  setRentalTerms(listingId: $listingId, input: $input)
}
`;

/** Last rental terms pushed per listing, so autosave does not resend unchanged terms. */
const lastSyncedTerms = new Map<string, string>();

const syncRentalTerms = async (draft: ListingDraft) => {
  if (draft.purpose !== 'RENT' || !draft.rental) return;
  const r = draft.rental;
  const input = {
    minDays: parseOptionalInt(r.minDays, 1, 365) ?? undefined,
    maxDays: parseOptionalInt(r.maxDays, 1, 365) ?? undefined,
    deposit: parseOptionalAmount(r.deposit) ?? undefined,
    kmPerDay: parseOptionalInt(r.kmPerDay, 1, 5000) ?? undefined,
    minDriverAge: parseOptionalInt(r.minDriverAge, 16, 100) ?? undefined,
  };
  if (!input.minDays) return; // not valid yet: wait for the user
  const listingId = draft._listingId ?? draft.id;
  const key = JSON.stringify(input);
  if (lastSyncedTerms.get(listingId) === key) return;
  await gqlRequest(SET_RENTAL_TERMS, { listingId, input });
  lastSyncedTerms.set(listingId, key);
};

/**
 * Every listing needs a seller profile. New users have none, so create a minimal one
 * (name from the account) and let the wizard's seller step fill in the rest.
 */
const ensureSellerProfile = async (): Promise<{ seller: SellerGql; accountEmail: string }> => {
  const { mySeller, me } = await gqlRequest<{
    mySeller: SellerGql | null;
    me: { fullName: string; email: string };
  }>(MY_SELLER_AND_ME);
  if (mySeller) return { seller: mySeller, accountEmail: me.email };
  const { createSeller } = await gqlRequest<{ createSeller: SellerGql }>(CREATE_SELLER, {
    input: { type: 'PRIVATE', name: me.fullName, city: '' },
  });
  return { seller: createSeller, accountEmail: me.email };
};

async function syncDraftToBackend(draft: ListingDraft) {
  const listingId = draft._listingId ?? draft.id;
  const price = draft.common.pricing.price ?? 0;

  await gqlRequest<{ updateListing: ListingGql }>(UPDATE_LISTING, {
    id: listingId,
    input: {
      title: draft.common.title,
      description: draft.common.description ?? '',
      price,
    },
  });

  if (draft.type === 'vehicle' && draft._vehicleId && draft.vehicle) {
    const v = draft.vehicle;
    // Only persist real URLs. Blob/data URLs are local-only preview artifacts
    // that must never reach the database.
    // The main photo goes first: every card shows imageUrls[0].
    const cleanUrls = [...draft.media.images]
      .sort((a, b) => Number(b.isMain) - Number(a.isMain))
      .map((img) => (img.url ?? '').trim())
      .filter((url) => url && !url.startsWith('blob:') && !url.startsWith('data:'));
    const imageUrls = cleanUrls.length > 0 ? cleanUrls : [];

    await gqlRequest<{ updateVehicle: IdGql }>(UPDATE_VEHICLE, {
      id: draft._vehicleId,
      input: {
        brand: v.brand,
        model: v.model,
        generation: v.generation || undefined,
        year: parseInt(v.year, 10) || 2020,
        mileage: parseInt(v.mileage, 10) || 0,
        // Omit a half-typed VIN so autosave still persists the rest of the car.
        // An empty string clears a previously saved value.
        ...(isValidVin(v.vin) ? { vin: normalizeVin(v.vin) } : {}),
        fuel: v.fuel || 'Petrol',
        transmission: v.transmission || 'Automatic',
        displacement: v.displacement || undefined,
        horsepower: v.horsepower || undefined,
        // Body style (the wizard's "category" for vehicles); unknown values are not sent.
        bodyType: isVehicleCategoryId(draft.common.category.trim()) ? draft.common.category.trim() : undefined,
        // Only send engine volume / power when the user entered valid values.
        engineVolume: parseEngineVolume(v.displacement),
        power: parsePower(v.horsepower),
        version: v.trim || undefined,
        drive: v.drivetrain || undefined,
        // Seller marks exist for cars on sale only; a rental never carries them.
        ...(draft.purpose === 'RENT'
          ? { isBarterAvailable: false, isUrgent: false }
          : {
              isBarterAvailable: Boolean(v.barter),
              ...(v.barter
                ? { barterWish: v.barterWish ?? '', barterSurcharge: v.barterSurcharge ?? '' }
                : {}),
              isUrgent: Boolean(v.urgent),
            }),
        condition: draft.common.condition,
        location: draft.seller.location || undefined,
        description: draft.common.description || undefined,
        price,
        currency: draft.common.pricing.currency,
        imageUrls,
      },
    });
  }

  if (draft.type === 'part' && draft._partId && draft.part) {
    const p = draft.part;
    await gqlRequest<{ updatePart: IdGql }>(UPDATE_PART, {
      id: draft._partId,
      input: {
        name: p.name,
        brand: p.brand,
        model: p.model,
        // One condition for the whole listing: the select on the first step.
        condition: draft.common.condition,
        oemCode: p.partNumber || undefined,
        stock: parseStock(p.stock),
        category: getPartCategoryKey(draft.common.category) ?? undefined,
        compatibility: p.compatibility
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        imageUrl: partImageUrl(draft) || undefined,
        description: draft.common.description || undefined,
        price,
        currency: draft.common.pricing.currency,
        location: draft.seller.location || undefined,
      },
    });
  }

  // The seller's corrections of the AI translations. Best effort: if the original text changed
  // in the same edit, the server makes new translations instead and refuses these.
  if (draft.type === 'part' && draft._partId && draft.part?.translations && draft.part.translationsEdited?.length) {
    const t = draft.part.translations;
    const translations = draft.part.translationsEdited
      .filter((lang) => lang !== t.source && t[lang]?.name?.trim())
      .map((lang) => ({ lang, name: t[lang]!.name, description: t[lang]!.description ?? '' }));
    if (translations.length) {
      try {
        await gqlRequest(UPDATE_PART_TRANSLATIONS, { id: draft._partId, translations });
      } catch (err) {
        console.error('Saving translations failed', err);
      }
    }
  }

  // The same for a car's description.
  if (draft.type === 'vehicle' && draft._vehicleId && draft.vehicle?.translations && draft.vehicle.translationsEdited?.length) {
    const t = draft.vehicle.translations;
    const translations = draft.vehicle.translationsEdited
      .filter((lang) => lang !== t.source && t[lang]?.description?.trim())
      .map((lang) => ({ lang, key: 'description', text: t[lang]!.description }));
    if (translations.length) {
      try {
        await gqlRequest(UPDATE_TEXT_TRANSLATIONS, { kind: 'vehicle', id: draft._vehicleId, translations });
      } catch (err) {
        console.error('Saving translations failed', err);
      }
    }
  }

  // Rental conditions: required to publish, so errors are not swallowed here.
  await syncRentalTerms(draft);

  // Seller contact is best-effort: a failure here must not block saving the listing itself.
  try {
    await syncSellerContact(draft);
  } catch (err) {
    console.error('Seller contact sync failed', err);
  }
}

export const createDraft = async (
  type: ListingType,
  purpose: ListingPurpose = 'SALE'
): Promise<ListingDraft> => {
  if (!getToken()) {
    throw new Error('Please log in to create a listing');
  }

  const { seller: sellerProfile, accountEmail } = await ensureSellerProfile();

  const { createListing: listing } = await gqlRequest<{ createListing: ListingGql }>(
    CREATE_LISTING,
    {
      input: {
        title: '',
        description: '',
        price: 0,
        ...(purpose === 'RENT' ? { purpose: 'RENT' } : {}),
      },
    }
  );

  const listingId = listing.id;

  let vehicleId: string | undefined;
  let partId: string | undefined;

  if (type === 'vehicle') {
    const { createVehicle: vehicle } = await gqlRequest<{ createVehicle: IdGql }>(
      CREATE_VEHICLE,
      {
        listingId,
        input: {
          brand: '',
          model: '',
          year: 2020,
          mileage: 0,
          fuel: 'Petrol',
          transmission: 'Automatic',
          engineVolume: 2.0,
          power: 150,
        },
      }
    );
    vehicleId = vehicle.id;
  } else {
    const { createPart: part } = await gqlRequest<{ createPart: IdGql }>(CREATE_PART, {
      listingId,
      input: {
        name: '',
        category: 'Other',
        brand: '',
        model: '',
        condition: 'used',
        stock: 0,
      },
    });
    partId = part.id;
  }

  const draft: ListingDraft = {
    id: listingId,
    type,
    purpose,
    ...(purpose === 'RENT' ? { rental: emptyRental() } : {}),
    status: 'draft',
    _listingId: listingId,
    _vehicleId: vehicleId,
    _partId: partId,
    common: {
      title: listing.title ?? '',
      description: listing.description ?? '',
      category: '',
      condition: 'used',
      pricing: {
        price: null,
        currency: 'AZN',
        negotiable: false,
        vatIncluded: false,
      },
    },
    media: { images: [], pendingUrl: '' },
    seller: {
      type: sellerProfile.type === 'PRIVATE' ? 'private' : 'dealer',
      name: sellerProfile.name,
      phone: sellerProfile.phone ?? '',
      email: sellerProfile.contactEmail || accountEmail,
      location: sellerProfile.city ?? '',
      showPhone: sellerProfile.showPhone,
    },
    vehicle:
      type === 'vehicle'
        ? {
            vin: '',
            brand: '',
            model: '',
            generation: '',
            year: '',
            displacement: '',
            horsepower: '',
            trim: '',
            mileage: '',
            transmission: '',
            fuel: '',
            drivetrain: '',
          }
        : undefined,
    part:
      type === 'part'
        ? {
            name: '',
            brand: '',
            model: '',
            partNumber: '',
            condition: 'used',
            compatibility: '',
            stock: '1',
          }
        : undefined,
  };

  const drafts = readDrafts();
  drafts[listingId] = draft;
  writeDrafts(drafts);

  return draft;
};

export const getDraft = async (draftId: string): Promise<ListingDraft | null> => {
  const drafts = readDrafts();
  return drafts[draftId] ?? null;
};

export const saveDraftPatch = async (
  draftId: string,
  patch: Partial<ListingDraft>
): Promise<ListingDraft> => {
  const drafts = readDrafts();
  const current = drafts[draftId];
  if (!current) {
    throw new Error('Draft not found');
  }
  const next = finalizeStatus(applyPatch(current, patch));
  drafts[draftId] = next;
  writeDrafts(drafts);

  try {
    await syncDraftToBackend(next);
  } catch (err) {
    console.error('Draft backend sync failed', err);
  }

  return next;
};

/**
 * Force a synchronous sync of the latest draft (including images) to the
 * backend. Call before `publishListing` to guarantee the DB has the most
 * recent `imageUrls` before the listing flips to published.
 */
export const forceSyncDraft = async (draftId: string): Promise<void> => {
  const drafts = readDrafts();
  const current = drafts[draftId];
  if (!current) return;
  await syncDraftToBackend(current);
};

export const useDraft = (draftId?: string) =>
  useQuery({
    queryKey: [DRAFT_QUERY_KEY, draftId],
    queryFn: () => (draftId ? getDraft(draftId) : null),
    enabled: Boolean(draftId),
    staleTime: 10_000,
  });

export const useCreateDraft = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, purpose }: { type: ListingType; purpose?: ListingPurpose }) =>
      createDraft(type, purpose),
    onSuccess: (draft) => {
      writeDrafts({ ...readDrafts(), [draft.id]: draft });
      queryClient.setQueryData([DRAFT_QUERY_KEY, draft.id], draft);
    },
  });
};

export const useSaveDraft = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ draftId, patch }: { draftId: string; patch: Partial<ListingDraft> }) =>
      saveDraftPatch(draftId, patch),
    onMutate: async ({ draftId, patch }) => {
      await queryClient.cancelQueries({ queryKey: [DRAFT_QUERY_KEY, draftId] });
      const previous = queryClient.getQueryData<ListingDraft | null>([
        DRAFT_QUERY_KEY,
        draftId,
      ]);
      if (previous) {
        const optimistic = finalizeStatus(applyPatch(previous, patch));
        queryClient.setQueryData([DRAFT_QUERY_KEY, draftId], optimistic);
      }
      return { previous };
    },
    onError: (_error, variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData([DRAFT_QUERY_KEY, variables.draftId], context.previous);
      }
    },
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: [DRAFT_QUERY_KEY, variables.draftId] });
    },
  });
};
