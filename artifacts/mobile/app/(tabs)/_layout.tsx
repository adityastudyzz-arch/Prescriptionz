import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

export default function TabsLayout() {
  const { isLoaded, isSignedIn } = useAuth();

  // Block rendering until auth state is resolved (prevents unauthenticated flash)
  if (!isLoaded) return null;

  // Unauthenticated users are deterministically sent to welcome
  if (!isSignedIn) return <Redirect href="/welcome" />;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="prescription-cramming/index" />
      <Stack.Screen name="prescription-cramming/[subject]" />
      <Stack.Screen name="prescription-cramming/session" />
    </Stack>
  );
}
