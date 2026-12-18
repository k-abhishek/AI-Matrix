import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { UserMemoryPersona } from '../types';
import type { Theme } from '../context/ThemeContext';

export type MemorySettingsTab = 'imports' | 'persona';

export interface UserInfo {
  userId: string | null;
  fullName: string | null;
  firstName: string | null;
  email: string | null;
  imageUrl: string | null;
  orgId: string | null;
  orgName: string | null;
  orgRole: string | null;
  isOrganization: boolean;
  isSignedIn: boolean;
  isLoaded: boolean;
}

export interface UserSettings {
  theme: Theme;
  locale: string;
  memoryTab: MemorySettingsTab;
  persona: UserMemoryPersona | null;
  personaLastSyncedAt: string | null;
}

export interface UserState {
  userInfo: UserInfo;
  settings: UserSettings;

  // Actions
  setUserInfo: (info: Partial<UserInfo>) => void;
  clearUserInfo: () => void;
  updateSettings: (updates: Partial<UserSettings>) => void;
  setTheme: (theme: Theme) => void;
  setLocale: (locale: string) => void;
  setMemoryTab: (tab: MemorySettingsTab) => void;
  setPersona: (persona: UserMemoryPersona | null) => void;
  resetSettings: () => void;
  reset: () => void;
}

const INITIAL_USER_INFO: UserInfo = {
  userId: null,
  fullName: null,
  firstName: null,
  email: null,
  imageUrl: null,
  orgId: null,
  orgName: null,
  orgRole: null,
  isOrganization: false,
  isSignedIn: false,
  isLoaded: false,
};

const INITIAL_SETTINGS: UserSettings = {
  theme: 'light',
  locale: 'en-US',
  memoryTab: 'imports',
  persona: null,
  personaLastSyncedAt: null,
};

const memoryFallbackStorage = new Map<string, string>();

const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
        return window.localStorage.getItem(name);
      }
    } catch {
      // Ignore storage access errors
    }
    return memoryFallbackStorage.get(name) ?? null;
  },
  setItem: (name, value) => {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
        window.localStorage.setItem(name, value);
        return;
      }
    } catch {
      // Ignore storage access errors
    }
    memoryFallbackStorage.set(name, value);
  },
  removeItem: (name) => {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage?.removeItem === 'function') {
        window.localStorage.removeItem(name);
        return;
      }
    } catch {
      // Ignore storage access errors
    }
    memoryFallbackStorage.delete(name);
  },
};

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      userInfo: INITIAL_USER_INFO,
      settings: INITIAL_SETTINGS,

      setUserInfo: (info) =>
        set((state) => ({
          userInfo: { ...state.userInfo, ...info },
        })),

      clearUserInfo: () =>
        set((state) => ({
          userInfo: { ...INITIAL_USER_INFO, isLoaded: true },
          settings: {
            ...state.settings,
            persona: null,
            personaLastSyncedAt: null,
          },
        })),

      updateSettings: (updates) =>
        set((state) => ({
          settings: { ...state.settings, ...updates },
        })),

      setTheme: (theme) =>
        set((state) =>
          state.settings.theme === theme
            ? state
            : { settings: { ...state.settings, theme } }
        ),

      setLocale: (locale) =>
        set((state) =>
          state.settings.locale === locale
            ? state
            : { settings: { ...state.settings, locale } }
        ),

      setMemoryTab: (memoryTab) =>
        set((state) =>
          state.settings.memoryTab === memoryTab
            ? state
            : { settings: { ...state.settings, memoryTab } }
        ),

      setPersona: (persona) =>
        set((state) => ({
          settings: {
            ...state.settings,
            persona,
            personaLastSyncedAt: persona ? new Date().toISOString() : null,
          },
        })),

      resetSettings: () => set({ settings: INITIAL_SETTINGS }),

      reset: () =>
        set({
          userInfo: INITIAL_USER_INFO,
          settings: INITIAL_SETTINGS,
        }),
    }),
    {
      name: 'ai-matrix-user-store',
      storage: createJSONStorage(() => safeStorage),
      // Persist only lightweight UI preferences; keep userInfo and persona in memory only.
      partialize: (state) => ({
        settings: {
          theme: state.settings.theme,
          locale: state.settings.locale,
          memoryTab: state.settings.memoryTab,
        },
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as
          | { settings?: Partial<Pick<UserSettings, 'theme' | 'locale' | 'memoryTab'>> }
          | undefined;
        return {
          ...currentState,
          settings: {
            ...currentState.settings,
            ...(persisted?.settings?.theme ? { theme: persisted.settings.theme } : {}),
            ...(persisted?.settings?.locale ? { locale: persisted.settings.locale } : {}),
            ...(persisted?.settings?.memoryTab
              ? { memoryTab: persisted.settings.memoryTab }
              : {}),
          },
        };
      },
    }
  )
);

export default useUserStore;
