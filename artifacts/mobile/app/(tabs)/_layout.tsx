import { Stack } from 'expo-router';

export default function TabsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="prescription-cramming/index" />
      <Stack.Screen name="prescription-cramming/[subject]" />
      <Stack.Screen name="prescription-cramming/session" />
    </Stack>
  );
}
