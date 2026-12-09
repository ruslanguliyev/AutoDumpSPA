import { gqlRequest } from '@/lib/graphql';
const TOKEN_KEY = 'autobaz-token';

export type AuthUser = {
  id: string;
  fullName: string;
  /** Null for accounts created by phone only. */
  email: string | null;
  /** SMS-confirmed phone in E.164, or null. */
  phone?: string | null;
  role: string;
  createdAt: string;
};

const REGISTER_MUTATION = `
  mutation Register($email: String!, $password: String!, $fullName: String!) {
    register(email: $email, password: $password, fullName: $fullName) {
      accessToken
      user {
        id
        fullName
        email
        phone
        role
        createdAt
      }
    }
  }
`;

const LOGIN_MUTATION = `
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      accessToken
      user {
        id
        fullName
        email
        phone
        role
        createdAt
      }
    }
  }
`;

const ME_QUERY = `
  query Me {
    me {
      id
      fullName
      email
      phone
      role
      createdAt
    }
  }
`;

export const saveAccessToken = (token: string) => {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_KEY, token);
};

export const clearAuthSession = () => {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
};

export const registerUser = async (payload: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ accessToken: string; user: AuthUser }> => {
  const data = await gqlRequest<{
    register: { accessToken: string; user: AuthUser };
  }>(REGISTER_MUTATION, {
    email: payload.email,
    password: payload.password,
    fullName: payload.fullName,
  });

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TOKEN_KEY, data.register.accessToken);
  }

  return data.register;
};

export const loginUser = async (payload: {
  email: string;
  password: string;
}): Promise<{ accessToken: string; user: AuthUser }> => {
  const data = await gqlRequest<{
    login: { accessToken: string; user: AuthUser };
  }>(LOGIN_MUTATION, {
    email: payload.email,
    password: payload.password,
  });

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TOKEN_KEY, data.login.accessToken);
  }

  return data.login;
};

export const fetchCurrentUser = async (
  accessToken?: string | null,
): Promise<AuthUser | null> => {
  const token =
    accessToken ??
    (typeof window !== 'undefined'
      ? window.localStorage.getItem(TOKEN_KEY)
      : null);

  if (!token) return null;

  try {
    const data = await gqlRequest<{ me: AuthUser | null }>(
      ME_QUERY,
      undefined,
      token,
    );
    return data.me ?? null;
  } catch {
    return null;
  }
};

export type PhoneCodeSent = {
  phone: string;
  expiresInSec: number;
  resendInSec: number;
  /** Development only: the code, returned while no real SMS gateway is connected. */
  devCode: string | null;
};

const PHONE_CODE_FIELDS = 'phone expiresInSec resendInSec devCode';

export const requestPhoneCode = async (payload: { phone: string; locale?: string }) => {
  const data = await gqlRequest<{ requestPhoneCode: PhoneCodeSent }>(
    `mutation RequestPhoneCode($phone: String!, $locale: String) {
      requestPhoneCode(phone: $phone, locale: $locale) { ${PHONE_CODE_FIELDS} }
    }`,
    { phone: payload.phone, locale: payload.locale ?? null },
    null,
  );
  return data.requestPhoneCode;
};

export const loginWithPhone = async (payload: {
  phone: string;
  code: string;
  fullName?: string;
}): Promise<{ accessToken: string; user: AuthUser }> => {
  const data = await gqlRequest<{ loginWithPhone: { accessToken: string; user: AuthUser } }>(
    `mutation LoginWithPhone($phone: String!, $code: String!, $fullName: String) {
      loginWithPhone(phone: $phone, code: $code, fullName: $fullName) {
        accessToken
        user { id fullName email phone role createdAt }
      }
    }`,
    { phone: payload.phone, code: payload.code, fullName: payload.fullName ?? null },
    null,
  );
  saveAccessToken(data.loginWithPhone.accessToken);
  return data.loginWithPhone;
};

export const requestPhoneLinkCode = async (payload: { phone: string; locale?: string }) => {
  const data = await gqlRequest<{ requestPhoneLinkCode: PhoneCodeSent }>(
    `mutation RequestPhoneLinkCode($phone: String!, $locale: String) {
      requestPhoneLinkCode(phone: $phone, locale: $locale) { ${PHONE_CODE_FIELDS} }
    }`,
    { phone: payload.phone, locale: payload.locale ?? null },
  );
  return data.requestPhoneLinkCode;
};

export const confirmPhoneLink = async (payload: { phone: string; code: string }) => {
  const data = await gqlRequest<{ confirmPhoneLink: { id: string; phone: string | null } }>(
    `mutation ConfirmPhoneLink($phone: String!, $code: String!) {
      confirmPhoneLink(phone: $phone, code: $code) { id phone }
    }`,
    payload,
  );
  return data.confirmPhoneLink;
};
