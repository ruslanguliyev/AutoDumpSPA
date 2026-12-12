import { gqlRequest } from '@/lib/graphql';

export type AccountInfo = {
  id: string;
  /** Null for accounts created by phone only. */
  email: string | null;
  /** SMS-confirmed phone in E.164, or null. */
  phone: string | null;
  fullName: string;
};

export type SellerProfile = {
  id: string;
  name: string;
  city: string;
  phone: string | null;
  showPhone: boolean;
  contactEmail: string | null;
};

export type SellerProfileInput = {
  name: string;
  city: string;
  /** Empty string removes the stored phone number. */
  phone: string;
  showPhone: boolean;
  /** Empty string removes the stored contact email. */
  contactEmail: string;
};

export const settingsApi = {
  me: () =>
    gqlRequest<{ me: AccountInfo }>(`query { me { id email phone fullName } }`).then((d) => d.me),

  updateName: (fullName: string) =>
    gqlRequest<{ updateProfile: AccountInfo }>(
      `mutation($fullName: String!) { updateProfile(input: { fullName: $fullName }) { id email phone fullName } }`,
      { fullName },
    ).then((d) => d.updateProfile),

  /** Returns a fresh access token: the old one (and every other session) is revoked by the server. */
  changePassword: (currentPassword: string, newPassword: string) =>
    gqlRequest<{ changePassword: { accessToken: string } }>(
      `mutation($currentPassword: String!, $newPassword: String!) {
        changePassword(input: { currentPassword: $currentPassword, newPassword: $newPassword }) {
          accessToken
        }
      }`,
      { currentPassword, newPassword },
    ).then((d) => d.changePassword.accessToken),

  mySeller: () =>
    gqlRequest<{ mySeller: SellerProfile | null }>(
      `query { mySeller { id name city phone showPhone contactEmail } }`,
    ).then((d) => d.mySeller),

  updateSeller: (input: SellerProfileInput) =>
    gqlRequest<{ updateSeller: SellerProfile }>(
      `mutation($input: UpdateSellerInput!) { updateSeller(input: $input) { id name city phone showPhone contactEmail } }`,
      { input },
    ).then((d) => d.updateSeller),
};
