import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'practicals.preferences.v1';

type Preferences = {
  autoScroll: boolean;
};

const DEFAULTS: Preferences = {
  autoScroll: true,
};

type PreferencesContextValue = {
  isLoaded: boolean;
  autoScroll: boolean;
  setAutoScroll: (value: boolean) => void;
};

const PreferencesContext = createContext<PreferencesContextValue>({
  isLoaded: false,
  autoScroll: DEFAULTS.autoScroll,
  setAutoScroll: () => {},
});

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<Preferences>;
          setPrefs({ ...DEFAULTS, ...parsed });
        } catch {}
      }
      setIsLoaded(true);
    });
  }, []);

  const save = (next: Preferences) => {
    setPrefs(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next));
  };

  const setAutoScroll = (value: boolean) => save({ ...prefs, autoScroll: value });

  return (
    <PreferencesContext.Provider value={{ isLoaded, autoScroll: prefs.autoScroll, setAutoScroll }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  return useContext(PreferencesContext);
}
