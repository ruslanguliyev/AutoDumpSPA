import { useAiChatStore } from '@/features/ai/chat/useAiChatStore';
import { useFiltersStore } from '@/features/filters/store/useFiltersStore';
import { useDashboardUIStore } from '@/dashboard/store/useDashboardUIStore';
import { useActiveProfileStore } from '@/store/useActiveProfileStore';
import { useFavoritesStore } from '@/shared/store/favoritesStore';
import { useThemeStore } from '@/shared/store/theme';
import { useUIStore } from '@/shared/store/uiStore';

/**
 * Loads every persisted store from browser storage. The stores use
 * `skipHydration`, so this runs once after the first render.
 */
export const hydrateStores = (): void => {
  for (const store of [
    useThemeStore,
    useUIStore,
    useFavoritesStore,
    useFiltersStore,
    useActiveProfileStore,
    useDashboardUIStore,
    useAiChatStore,
  ]) {
    void store.persist.rehydrate();
  }
};
