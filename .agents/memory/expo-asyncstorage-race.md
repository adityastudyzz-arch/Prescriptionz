---
name: Expo AsyncStorage race pattern
description: Screens that read sync in-memory caches populated from AsyncStorage must gate on isLoaded to avoid cold-launch misses.
---

When using the init-on-mount / sync-read pattern (init async, reads sync from module cache):

- The provider calls `initProgressStore()` and `initSessionStore()` on mount.
- Until both resolve, module-level caches are empty/null.
- Screens that fire `useFocusEffect` or `useEffect` on first render can read stale empty caches.

**Rule:** Always gate cache reads on `isLoaded` from context. Use **both** a `useEffect([isLoaded])` for the cold-launch case and `useFocusEffect([isLoaded])` for the return-to-screen case.

**Why:** On cold launch, the JS engine renders the screen before the async `await AsyncStorage.getItem(...)` inside the init function resolves. Without the gate, persisted session/progress data is silently dropped.

**How to apply:** In every screen that reads progress or session caches: check `if (!isLoaded) return;` or use `useEffect(() => { if (isLoaded) { ... } }, [isLoaded])`.
