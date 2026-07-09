import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  initProgressStore,
  getAllProgress,
  subscribeToProgress,
  type CardProgress,
} from '@/lib/progressStore';
import { initSessionStore } from '@/lib/sessionStore';

type ProgressContextType = {
  isLoaded: boolean;
  progress: Record<string, CardProgress>;
};

const ProgressContext = createContext<ProgressContextType>({
  isLoaded: false,
  progress: {},
});

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    Promise.all([initProgressStore(), initSessionStore()]).then(() => {
      setIsLoaded(true);
    });
    return subscribeToProgress(() => setTick((t) => t + 1));
  }, []);

  // tick is used to trigger re-renders when progress changes
  void tick;

  return (
    <ProgressContext.Provider value={{ isLoaded, progress: getAllProgress() }}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgressContext() {
  return useContext(ProgressContext);
}
