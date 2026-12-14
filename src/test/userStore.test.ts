import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUserStore } from '../store/userStore';
import type { UserMemoryPersona } from '../types';

function createMockStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

const SAMPLE_PERSONA: UserMemoryPersona = {
  communicationStyle: 'Concise and technical',
  responsePreferences: 'Bullet points with code examples',
  workingStyle: 'Iterative',
  interests: ['TypeScript', 'AI Agents'],
  professionalContext: 'Senior Frontend Engineer',
  adaptiveLearningEnabled: true,
  updatedAt: '2026-12-14T10:00:00.000Z',
};

describe('useUserStore', () => {
  beforeEach(() => {
    if (typeof localStorage === 'undefined' || typeof localStorage.clear !== 'function') {
      const mockStorage = createMockStorage();
      vi.stubGlobal('localStorage', mockStorage);
      Object.defineProperty(window, 'localStorage', {
        value: mockStorage,
        configurable: true,
        writable: true,
      });
    }
    localStorage.clear();
    useUserStore.getState().reset();
  });

  it('stores and clears user information', () => {
    useUserStore.getState().setUserInfo({
      userId: 'user_123',
      fullName: 'Ada Lovelace',
      firstName: 'Ada',
      email: 'ada@example.com',
      orgId: 'org_456',
      orgName: 'Analytical Engines',
      orgRole: 'org:admin',
      isOrganization: true,
      isSignedIn: true,
      isLoaded: true,
    });

    const { userInfo } = useUserStore.getState();
    expect(userInfo.userId).toBe('user_123');
    expect(userInfo.fullName).toBe('Ada Lovelace');
    expect(userInfo.isOrganization).toBe(true);
    expect(userInfo.isSignedIn).toBe(true);

    useUserStore.getState().setPersona(SAMPLE_PERSONA);
    useUserStore.getState().clearUserInfo();

    const cleared = useUserStore.getState();
    expect(cleared.userInfo.userId).toBeNull();
    expect(cleared.userInfo.isSignedIn).toBe(false);
    expect(cleared.userInfo.isLoaded).toBe(true);
    expect(cleared.settings.persona).toBeNull();
    expect(cleared.settings.personaLastSyncedAt).toBeNull();
  });

  it('updates user settings and persona in memory', () => {
    useUserStore.getState().setTheme('dark');
    useUserStore.getState().setMemoryTab('persona');
    useUserStore.getState().setPersona(SAMPLE_PERSONA);

    const { settings } = useUserStore.getState();
    expect(settings.theme).toBe('dark');
    expect(settings.memoryTab).toBe('persona');
    expect(settings.persona).toEqual(SAMPLE_PERSONA);
    expect(settings.personaLastSyncedAt).toBeTruthy();

    useUserStore.getState().updateSettings({ theme: 'light' });
    expect(useUserStore.getState().settings.theme).toBe('light');
  });

  it('persists only theme and memoryTab to localStorage, excluding userInfo and persona', () => {
    useUserStore.getState().setUserInfo({
      userId: 'user_secret',
      email: 'secret@example.com',
      isSignedIn: true,
    });
    useUserStore.getState().setTheme('dark');
    useUserStore.getState().setMemoryTab('persona');
    useUserStore.getState().setPersona(SAMPLE_PERSONA);

    const raw = localStorage.getItem('ai-matrix-user-store');
    expect(raw).toBeTruthy();

    const parsed = JSON.parse(raw!);
    expect(parsed.state.settings).toEqual({
      theme: 'dark',
      memoryTab: 'persona',
    });
    expect(parsed.state.userInfo).toBeUndefined();
    expect(parsed.state.settings.persona).toBeUndefined();
    expect(parsed.state.settings.personaLastSyncedAt).toBeUndefined();
  });

  it('resets settings cleanly', () => {
    useUserStore.getState().setTheme('dark');
    useUserStore.getState().setMemoryTab('persona');
    useUserStore.getState().setPersona(SAMPLE_PERSONA);

    useUserStore.getState().resetSettings();

    const { settings } = useUserStore.getState();
    expect(settings.theme).toBe('light');
    expect(settings.memoryTab).toBe('imports');
    expect(settings.persona).toBeNull();
    expect(settings.personaLastSyncedAt).toBeNull();
  });
});
