import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { SUBJECTS } from '@/lib/content';
import { readActiveSession, writeActiveSession, type ActiveSession } from '@/lib/sessionStore';
import { useProgressContext } from '@/context/ProgressContext';
import { useAuth } from '@/context/AuthContext';

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isLoaded } = useProgressContext();
  const { user } = useAuth();
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);

  // Populate once stores are loaded on cold launch
  useEffect(() => {
    if (isLoaded) {
      setActiveSession(readActiveSession());
    }
  }, [isLoaded]);

  // Re-sync whenever the screen comes back into focus (e.g. after a session)
  useFocusEffect(
    useCallback(() => {
      if (isLoaded) {
        setActiveSession(readActiveSession());
      }
    }, [isLoaded]),
  );

  const currentSession =
    activeSession?.status === 'active' ? activeSession : null;

  const resolveSession = () => {
    if (!currentSession) return;
    const resolved: ActiveSession = {
      ...currentSession,
      status: 'done',
      completedAt: Date.now(),
      updatedAt: Date.now(),
    };
    writeActiveSession(resolved);
    setActiveSession(resolved);
  };

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  const s = makeStyles(colors);

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingTop: topInset + 16, paddingBottom: bottomInset + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header row */}
        <View style={s.headerRow}>
          <View>
            <Text style={s.label}>CORPUS MEDICUS</Text>
            <Text style={s.title}>Pharmacology</Text>
          </View>
          <Pressable
            style={({ pressed }) => [s.gearBtn, { opacity: pressed ? 0.7 : 1 }]}
            onPress={() => router.push('/settings')}
            hitSlop={8}
          >
            <Feather name="settings" size={18} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <Text style={s.subtitle}>
          Prescription practice built for active recall.
        </Text>

        {/* Active session banner */}
        {currentSession && (
          <View style={s.sessionBanner}>
            <View style={s.sessionBannerLeft}>
              <Text style={[s.sessionBannerLabel, { color: colors.accent }]}>
                ACTIVE SESSION
              </Text>
              <Text style={s.sessionBannerTitle}>
                {SUBJECTS.find((s) => s.slug === currentSession.subject)
                  ?.name ?? currentSession.subject}{' '}
                · {currentSession.deck}
              </Text>
              <Text style={s.sessionBannerSub}>
                Resume from card {currentSession.index + 1}
              </Text>
            </View>
            <View style={s.sessionBannerActions}>
              <Pressable
                style={({ pressed }) => [
                  s.resumeBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() =>
                  router.push({
                    pathname: '/prescription-cramming/session',
                    params: {
                      subject: currentSession.subject,
                      deck: currentSession.deck,
                      hidden: currentSession.hidden.join(','),
                      ctx: String(currentSession.ctx),
                    },
                  })
                }
              >
                <Text style={s.resumeBtnText}>Resume</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  s.doneBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={resolveSession}
              >
                <Text style={s.doneBtnText}>Done</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Tools */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>TOOLS</Text>
          <ToolCard
            title="Prescription Cramming"
            description="Structured prescriptions with selectable blanks, progressive reveal, and Exam Day priority."
            active
            onPress={() => router.push('/prescription-cramming')}
          />
          <ToolCard
            title="Drug Mechanism Sprint"
            description="Timed MoA matching across drug classes."
          />
          <ToolCard
            title="ADR Challenge"
            description="Recognize adverse drug reactions from clinical vignettes."
          />
          <ToolCard
            title="Drug Interaction Trainer"
            description="Practice common interactions before they become exam traps."
          />
          <ToolCard
            title="Dose Recall"
            description="Rapid-fire dose-only recall across a subject."
          />
        </View>
      </ScrollView>
    </View>
  );
}

function ToolCard({
  title,
  description,
  active,
  onPress,
}: {
  title: string;
  description: string;
  active?: boolean;
  onPress?: () => void;
}) {
  const colors = useColors();
  const s = makeStyles(colors);

  return (
    <Pressable
      style={({ pressed }) => [
        s.toolCard,
        !active && s.toolCardDisabled,
        { opacity: active && pressed ? 0.75 : 1 },
      ]}
      onPress={active ? onPress : undefined}
      disabled={!active}
    >
      <View style={s.toolCardRow}>
        <Text style={s.toolCardTitle}>{title}</Text>
        {active ? (
          <View style={[s.badge, { backgroundColor: colors.accent + '22', borderColor: colors.accent + '50' }]}>
            <Text style={[s.badgeText, { color: colors.accent }]}>OPEN</Text>
          </View>
        ) : (
          <View style={[s.badge, { backgroundColor: colors.border, borderColor: colors.border }]}>
            <Text style={[s.badgeText, { color: colors.mutedForeground }]}>SOON</Text>
          </View>
        )}
      </View>
      <Text style={s.toolCardDesc}>{description}</Text>
    </Pressable>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1 },
    scroll: { paddingHorizontal: 20 },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    gearBtn: {
      marginTop: 6,
      padding: 4,
    },
    label: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 10,
      letterSpacing: 2,
      color: colors.mutedForeground,
      marginBottom: 4,
    },
    title: {
      fontFamily: 'Inter_700Bold',
      fontSize: 34,
      color: colors.foreground,
      letterSpacing: -0.5,
    },
    subtitle: {
      fontFamily: 'Inter_400Regular',
      fontSize: 14,
      color: colors.mutedForeground,
      lineHeight: 20,
      marginBottom: 24,
    },
    section: { gap: 8 },
    sectionLabel: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 10,
      letterSpacing: 2,
      color: colors.mutedForeground,
      marginBottom: 4,
    },
    toolCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      padding: 16,
    },
    toolCardDisabled: { opacity: 0.45 },
    toolCardRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
      gap: 8,
    },
    toolCardTitle: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 15,
      color: colors.foreground,
      flex: 1,
    },
    badge: {
      borderWidth: 1,
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    badgeText: {
      fontFamily: 'Inter_700Bold',
      fontSize: 9,
      letterSpacing: 1.5,
    },
    toolCardDesc: {
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 18,
    },
    sessionBanner: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.accent + '40',
      borderRadius: colors.radius,
      padding: 14,
      marginBottom: 20,
      gap: 12,
    },
    sessionBannerLeft: { gap: 3 },
    sessionBannerLabel: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 9,
      letterSpacing: 2,
    },
    sessionBannerTitle: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.foreground,
    },
    sessionBannerSub: {
      fontFamily: 'Inter_400Regular',
      fontSize: 12,
      color: colors.mutedForeground,
    },
    sessionBannerActions: {
      flexDirection: 'row',
      gap: 8,
    },
    resumeBtn: {
      backgroundColor: colors.foreground,
      borderRadius: colors.radius,
      paddingHorizontal: 16,
      paddingVertical: 9,
    },
    resumeBtnText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
      color: colors.background,
    },
    doneBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingHorizontal: 16,
      paddingVertical: 9,
    },
    doneBtnText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
      color: colors.foreground,
    },
  });
}
