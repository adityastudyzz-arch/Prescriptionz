import React, { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import {
  ThemePreference,
  useThemeContext,
} from '@/context/ThemeContext';
import { usePreferences } from '@/context/PreferencesContext';
import { initProgressStore } from '@/lib/progressStore';
import { initSessionStore } from '@/lib/sessionStore';

const PROGRESS_KEY = 'practicals.progress.v1';
const SESSION_KEY = 'practicals.active-session.v1';
const LAST_SESSION_KEY = 'practicals.last-session.v1';

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const { preference, setPreference } = useThemeContext();
  const { autoScroll, setAutoScroll } = usePreferences();
  const [resetting, setResetting] = useState(false);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/welcome');
        },
      },
    ]);
  };

  const handleReset = () => {
    Alert.alert(
      'Reset all progress',
      'This will permanently delete your review history, SM-2 scores, and flags for every card. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            setResetting(true);
            try {
              await Promise.all([
                AsyncStorage.removeItem(PROGRESS_KEY),
                AsyncStorage.removeItem(SESSION_KEY),
                AsyncStorage.removeItem(LAST_SESSION_KEY),
              ]);
              await Promise.all([initProgressStore(), initSessionStore()]);
            } finally {
              setResetting(false);
            }
            Alert.alert('Done', 'All progress has been reset.');
          },
        },
      ],
    );
  };

  const s = makeStyles(colors);

  const ThemeOption = ({
    label,
    value,
    icon,
  }: {
    label: string;
    value: ThemePreference;
    icon: string;
  }) => {
    const active = preference === value;
    return (
      <Pressable
        style={({ pressed }) => [
          s.themeOption,
          active && { backgroundColor: colors.foreground, borderColor: colors.foreground },
          { opacity: pressed ? 0.75 : 1 },
        ]}
        onPress={() => setPreference(value)}
      >
        <Feather
          name={icon as any}
          size={16}
          color={active ? colors.background : colors.mutedForeground}
        />
        <Text
          style={[
            s.themeOptionText,
            active && { color: colors.background },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingTop: topInset + 12, paddingBottom: bottomInset + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={s.headerRow}>
          <Pressable
            style={({ pressed }) => [s.backBtn, { opacity: pressed ? 0.7 : 1 }]}
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={16} color={colors.background} />
          </Pressable>
        </View>

        <Text style={s.title}>Settings</Text>

        {/* Account section */}
        <SectionHeader label="Account" colors={colors} />
        <View style={s.accountCard}>
          <View style={s.avatarCircle}>
            <Text style={s.avatarText}>
              {user?.name?.charAt(0).toUpperCase() ?? 'U'}
            </Text>
          </View>
          <View style={s.accountInfo}>
            <Text style={s.accountName}>{user?.name ?? 'Unknown'}</Text>
            <Text style={s.accountEmail}>{user?.email ?? ''}</Text>
          </View>
        </View>

        {/* Theme section */}
        <SectionHeader label="Appearance" colors={colors} />
        <View style={s.themeRow}>
          <ThemeOption label="Light" value="light" icon="sun" />
          <ThemeOption label="Dark" value="dark" icon="moon" />
          <ThemeOption label="System" value="system" icon="smartphone" />
        </View>

        {/* Study section */}
        <SectionHeader label="Study" colors={colors} />
        <View style={s.listCard}>
          <View style={s.listRow}>
            <View style={s.listRowLeft}>
              <Feather name="arrow-down-circle" size={16} color={colors.mutedForeground} />
              <View style={{ gap: 2 }}>
                <Text style={s.listRowText}>Auto-scroll</Text>
                <Text style={[s.listRowSubtext, { color: colors.mutedForeground }]}>
                  Scroll to next drug after last field reveals
                </Text>
              </View>
            </View>
            <Pressable
              style={[
                s.toggle,
                { backgroundColor: autoScroll ? colors.accent : colors.border },
              ]}
              onPress={() => setAutoScroll(!autoScroll)}
              hitSlop={8}
            >
              <View
                style={[
                  s.toggleThumb,
                  { transform: [{ translateX: autoScroll ? 18 : 2 }] },
                ]}
              />
            </Pressable>
          </View>
        </View>

        {/* Data section */}
        <SectionHeader label="Data" colors={colors} />
        <View style={s.listCard}>
          <Pressable
            style={({ pressed }) => [s.listRow, { opacity: pressed ? 0.7 : 1 }]}
            onPress={handleReset}
            disabled={resetting}
          >
            <View style={s.listRowLeft}>
              <Feather name="trash-2" size={16} color={colors.destructive} />
              <Text style={[s.listRowText, { color: colors.destructive }]}>
                {resetting ? 'Resetting…' : 'Reset all progress'}
              </Text>
            </View>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <Text style={s.resetNote}>
          Removes all SM-2 scores, review history, and flagged cards. Card
          content is untouched.
        </Text>

        {/* Sign out */}
        <SectionHeader label="Session" colors={colors} />
        <View style={s.listCard}>
          <Pressable
            style={({ pressed }) => [s.listRow, { opacity: pressed ? 0.7 : 1 }]}
            onPress={handleSignOut}
          >
            <View style={s.listRowLeft}>
              <Feather name="log-out" size={16} color={colors.mutedForeground} />
              <Text style={s.listRowText}>Sign out</Text>
            </View>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </Pressable>
        </View>

        {/* Version */}
        <Text style={s.version}>Corpus Medicus · Rx Cramming · v1.0.0</Text>
      </ScrollView>
    </View>
  );
}

function SectionHeader({
  label,
  colors,
}: {
  label: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <Text
      style={{
        fontFamily: 'Inter_600SemiBold',
        fontSize: 10,
        letterSpacing: 2,
        color: colors.mutedForeground,
        marginBottom: 8,
        marginTop: 24,
      }}
    >
      {label.toUpperCase()}
    </Text>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1 },
    scroll: { paddingHorizontal: 20 },
    headerRow: { marginBottom: 16 },
    backBtn: {
      alignSelf: 'flex-start',
      backgroundColor: colors.foreground,
      borderRadius: 20,
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontFamily: 'Inter_700Bold',
      fontSize: 30,
      color: colors.foreground,
      letterSpacing: -0.5,
      marginBottom: 4,
    },
    // Account
    accountCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      padding: 16,
    },
    avatarCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontFamily: 'Inter_700Bold',
      fontSize: 20,
      color: '#ffffff',
    },
    accountInfo: { gap: 2 },
    accountName: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 15,
      color: colors.foreground,
    },
    accountEmail: {
      fontFamily: 'Inter_400Regular',
      fontSize: 12,
      color: colors.mutedForeground,
    },
    // Theme
    themeRow: {
      flexDirection: 'row',
      gap: 8,
    },
    themeOption: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingVertical: 12,
    },
    themeOptionText: {
      fontFamily: 'Inter_500Medium',
      fontSize: 12,
      color: colors.mutedForeground,
    },
    // List card
    listCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      overflow: 'hidden',
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    listRowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    listRowText: {
      fontFamily: 'Inter_500Medium',
      fontSize: 14,
      color: colors.foreground,
    },
    listRowSubtext: {
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
      lineHeight: 15,
    },
    toggle: {
      width: 42,
      height: 26,
      borderRadius: 13,
      justifyContent: 'center',
    },
    toggleThumb: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: '#ffffff',
    },
    resetNote: {
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
      color: colors.mutedForeground,
      lineHeight: 16,
      marginTop: 8,
    },
    version: {
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
      color: colors.mutedForeground,
      textAlign: 'center',
      marginTop: 40,
    },
  });
}
