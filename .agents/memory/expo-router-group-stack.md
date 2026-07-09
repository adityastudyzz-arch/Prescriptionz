---
name: Expo Router (tabs) as Stack
description: Route group names like (tabs) are purely cosmetic; the layout file inside can use any navigator (Stack, Tabs, Drawer).
---

In Expo Router, a route group `(groupname)` is just a URL-invisible segment for organizing files. The `(tabs)` name carries no framework-level meaning — Expo Router doesn't enforce that it must use a Tabs navigator.

**Rule:** To convert a Tabs scaffold to a Stack, just rewrite `app/(tabs)/_layout.tsx` to return `<Stack>` instead of `<Tabs>`. No other configuration changes are needed.

**Why:** The scaffold generates a `(tabs)` group with Tabs by default, but the group structure can host any navigator.

**How to apply:** For apps that need pure stack navigation (no tab bar), keep the `(tabs)` directory name for file organization but use `<Stack screenOptions={{ headerShown: false }}>` in the layout. All nested routes continue to work correctly.
