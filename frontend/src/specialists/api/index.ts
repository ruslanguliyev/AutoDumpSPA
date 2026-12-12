import { specialistsGraphqlApi } from '@/specialists/api/specialists.graphql';
import { specialistsMockApi } from '@/specialists/api/specialists.mock';
import type { SpecialistsDataProvider } from '@/shared/api/specialists.provider';

const shouldUseMocks = (): boolean => {
  const envFlag = process.env.NEXT_PUBLIC_USE_SPECIALISTS_MOCKS;
  if (envFlag !== undefined) return String(envFlag) !== 'false';
  return false; // use real backend by default
};

export const specialistsApi: SpecialistsDataProvider = shouldUseMocks()
  ? specialistsMockApi
  : specialistsGraphqlApi;
