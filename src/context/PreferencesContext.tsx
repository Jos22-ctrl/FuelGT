import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type DefaultFuelPreference = 'all' | 'superior' | 'regular' | 'diesel';
export type DefaultModalityPreference = 'all' | 'self_service' | 'full_service';

export interface FuelGtPreferences {
  theme: ThemePreference;
  defaultFuel: DefaultFuelPreference;
  defaultModality: DefaultModalityPreference;
  showMemBaseline: boolean;
}

const STORAGE_KEY = 'fuelgt.preferences.v1';

const DEFAULT_PREFERENCES: FuelGtPreferences = {
  theme: 'light',
  defaultFuel: 'all',
  defaultModality: 'all',
  showMemBaseline: true,
};

function loadPreferences(): FuelGtPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<FuelGtPreferences>;
    return {
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
          ? parsed.theme
          : DEFAULT_PREFERENCES.theme,
      defaultFuel:
        parsed.defaultFuel === 'all' ||
        parsed.defaultFuel === 'superior' ||
        parsed.defaultFuel === 'regular' ||
        parsed.defaultFuel === 'diesel'
          ? parsed.defaultFuel
          : DEFAULT_PREFERENCES.defaultFuel,
      defaultModality:
        parsed.defaultModality === 'all' ||
        parsed.defaultModality === 'self_service' ||
        parsed.defaultModality === 'full_service'
          ? parsed.defaultModality
          : DEFAULT_PREFERENCES.defaultModality,
      showMemBaseline:
        typeof parsed.showMemBaseline === 'boolean'
          ? parsed.showMemBaseline
          : DEFAULT_PREFERENCES.showMemBaseline,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeClass(theme: ThemePreference): 'light' | 'dark' {
  const resolved: 'light' | 'dark' =
    theme === 'system' ? (getSystemPrefersDark() ? 'dark' : 'light') : theme;
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    document.documentElement.style.colorScheme = resolved;
  }
  return resolved;
}

export function initializeThemeBeforeRender(): void {
  const prefs = loadPreferences();
  applyThemeClass(prefs.theme);
}

interface PreferencesContextValue {
  preferences: FuelGtPreferences;
  resolvedTheme: 'light' | 'dark';
  updatePreferences: (patch: Partial<FuelGtPreferences>) => void;
  toggleDarkMode: () => void;
  resetPreferences: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<FuelGtPreferences>(loadPreferences);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
    applyThemeClass(loadPreferences().theme)
  );

  useEffect(() => {
    const resolved = applyThemeClass(preferences.theme);
    setResolvedTheme(resolved);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, [preferences]);

  useEffect(() => {
    if (preferences.theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setResolvedTheme(applyThemeClass('system'));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [preferences.theme]);

  const updatePreferences = useCallback((patch: Partial<FuelGtPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setPreferences((prev) => {
      const currentResolved =
        prev.theme === 'system' ? (getSystemPrefersDark() ? 'dark' : 'light') : prev.theme;
      return { ...prev, theme: currentResolved === 'dark' ? 'light' : 'dark' };
    });
  }, []);

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        resolvedTheme,
        updatePreferences,
        toggleDarkMode,
        resetPreferences,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences debe utilizarse dentro de PreferencesProvider');
  return ctx;
}
