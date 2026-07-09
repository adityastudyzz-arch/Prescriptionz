import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import {
  FIELD_KEYS,
  FIELD_LABELS,
  PRESETS,
  SUBJECTS,
  cardsBySubject,
  type FieldKey,
} from '@/lib/content';
import {
  createActiveSession,
  readLastSession,
  writeActiveSession,
  writeLastSession,
  type SessionDeck,
} from '@/lib/sessionStore';
import { getAllProgress } from '@/lib/progressStore';

const DECKS: [SessionDeck, string][] = [
  ['all', 'Study All'],
  ['new', 'New Only'],
  ['weak', 'Weak'],
  ['revise', 'Revise'],
  ['exam', 'Exam Day'],
  ['random', 'Random'],
];

export default function SubjectScreen() {
  const { subject: subjectSlug } = useLocalSearchParams<{ subject: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const subject = SUBJECTS.find((s) => s.slug === subjectSlug);
  const cards = useMemo(
    () => cardsBySubject(subjectSlug ?? ''),
    [subjectSlug],
  );

  const [hidden, setHidden] = useState<Set<FieldKey>>(
    new Set(['drug', 'dose', 'frequency']),
  );
  const [hideCondition, setHideCondition] = useState(false);
  const [deck, setDeck] = useState<SessionDeck>('all');

  const progress = getAllProgress();
  const now = Date.now();
  const lastSession = readLastSession(subjectSlug);

  const deckCounts: Record<SessionDeck, number> = {
    all: cards.filter((c) => {
      const p = progress[c.id];
      return !p || p.due_at <= now;
    }).length,
    continue: lastSession ? 1 : 0,
    random: cards.length,
    weak: cards.filter((c) =>
      progress[c.id]?.history.some((h) => h.result === 'again'),
    ).length,
    revise: cards.filter((c) => progress[c.id]?.flags.revise_later).length,
    exam: cards.filter((c) => progress[c.id]?.flags.exam_day).length,
    new: cards.filter(
      (c) => !progress[c.id] || progress[c.id].ease_state === 'new',
    ).length,
  };

  const toggle = (key: FieldKey) => {
    const next = new Set(hidden);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setHidden(next);
    Haptics.selectionAsync();
  };

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setHidden(new Set(preset.hidden));
    setHideCondition(preset.id === 6);
    Haptics.selectionAsync();
  };

  const canStart = hidden.size > 0 && deckCounts[deck] > 0;

  const start = () => {
    if (!canStart || !subjectSlug) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const hiddenArr = Array.from(hidden) as FieldKey[];
    const ctx: 0 | 1 = hideCondition ? 1 : 0;
    writeLastSession({ subject: subjectSlug, deck, hidden: hiddenArr, ctx });
    writeActiveSession(
      createActiveSession({
        id: `${subjectSlug}:${Date.now()}`,
        subject: subjectSlug,
        deck,
        hidden: hiddenArr,
        ctx,
        deckIds: [],
        status: 'active',
      }),
    );
    router.push({
      pathname: '/prescription-cramming/session',
      params: {
        subject: subjectSlug,
        deck,
        hidden: hiddenArr.join(','),
        ctx: String(ctx),
      },
    });
  };

  if (!subject) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            color: colors.foreground,
            fontFamily: 'Inter_600SemiBold',
            fontSize: 18,
          }}
        >
          Subject not found
        </Text>
      </View>
    );
  }

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const ACTION_BAR_HEIGHT = 80 + bottomInset;

  const s = makeStyles(colors);

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          s.scroll,
          {
            paddingTop: topInset + 12,
            paddingBottom: ACTION_BAR_HEIGHT + 16,
          },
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
          <Text style={s.savedLabel}>Auto-saved</Text>
        </View>

        <View style={s.titleBlock}>
          <Text style={s.crumb}>PRESCRIPTION CRAMMING</Text>
          <Text style={s.title}>{subject.name}</Text>
          <Text style={s.subtitle}>
            Pick a deck, hide the fields you want to recall.
          </Text>
        </View>

        {/* Topics */}
        <Section label="Topics">
          <View style={s.topicsGrid}>
            {subject.topics.map((topic) => {
              const ready = cards.some((c) => c.topic === topic);
              return (
                <View key={topic} style={[s.topicChip, !ready && s.topicChipDim]}>
                  <Text style={s.topicChipText}>{topic}</Text>
                  {ready && (
                    <View style={s.topicDot} />
                  )}
                </View>
              );
            })}
          </View>
        </Section>

        {/* Deck source */}
        <Section label="Deck source">
          <View style={s.deckGrid}>
            {DECKS.map(([id, label]) => {
              const count = deckCounts[id];
              const unavail = count === 0;
              const active = deck === id;
              return (
                <Pressable
                  key={id}
                  style={({ pressed }) => [
                    s.deckBtn,
                    active && s.deckBtnActive,
                    unavail && s.deckBtnDisabled,
                    { opacity: pressed && !unavail ? 0.7 : 1 },
                  ]}
                  onPress={() => {
                    if (!unavail) {
                      setDeck(id);
                      Haptics.selectionAsync();
                    }
                  }}
                  disabled={unavail}
                >
                  <Text
                    style={[
                      s.deckBtnLabel,
                      active && s.deckBtnLabelActive,
                    ]}
                  >
                    {label}
                  </Text>
                  <Text
                    style={[
                      s.deckBtnCount,
                      active && s.deckBtnCountActive,
                    ]}
                  >
                    {unavail ? '—' : count}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        {/* Hide fields */}
        <Section label="Hide fields">
          <View style={s.fieldsStack}>
            {FIELD_KEYS.filter((k) => k !== 'follow_up').map((key) => (
              <Pressable
                key={key}
                style={({ pressed }) => [
                  s.fieldRow,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() => toggle(key)}
              >
                <Text style={s.fieldLabel}>{FIELD_LABELS[key]}</Text>
                <View
                  style={[
                    s.checkbox,
                    hidden.has(key) && {
                      backgroundColor: colors.accent,
                      borderColor: colors.accent,
                    },
                  ]}
                >
                  {hidden.has(key) && (
                    <Feather
                      name="check"
                      size={11}
                      color={colors.accentForeground}
                    />
                  )}
                </View>
              </Pressable>
            ))}
            {/* Hide condition toggle */}
            <Pressable
              style={({ pressed }) => [
                s.fieldRow,
                { opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={() => {
                setHideCondition((v) => !v);
                Haptics.selectionAsync();
              }}
            >
              <View>
                <Text style={s.fieldLabel}>Hide condition name</Text>
                <Text style={s.fieldSubLabel}>Advanced mode</Text>
              </View>
              <View
                style={[
                  s.checkbox,
                  hideCondition && {
                    backgroundColor: colors.amber,
                    borderColor: colors.amber,
                  },
                ]}
              >
                {hideCondition && (
                  <Feather name="check" size={11} color={colors.amberForeground} />
                )}
              </View>
            </Pressable>
          </View>
        </Section>

        {/* Presets */}
        <Section label="Presets">
          <View style={s.presetsGrid}>
            {PRESETS.map((preset) => (
              <Pressable
                key={preset.id}
                style={({ pressed }) => [
                  s.presetBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() => applyPreset(preset)}
              >
                <Text style={s.presetNum}>
                  {String(preset.id).padStart(2, '0')}
                </Text>
                <Text style={s.presetName}>{preset.name}</Text>
              </Pressable>
            ))}
          </View>
        </Section>
      </ScrollView>

      {/* Action bar */}
      <View
        style={[
          s.actionBar,
          { paddingBottom: bottomInset + 12, borderTopColor: colors.border },
        ]}
      >
        <Pressable
          style={({ pressed }) => [
            s.startBtn,
            !canStart && s.startBtnDisabled,
            { opacity: pressed && canStart ? 0.85 : 1 },
          ]}
          onPress={start}
          disabled={!canStart}
        >
          <Text style={s.startBtnText}>
            {deckCounts[deck] === 0
              ? 'Deck unavailable'
              : hidden.size === 0
                ? 'Pick at least one field'
                : 'Start session'}
          </Text>
          {canStart && (
            <Feather name="arrow-right" size={16} color={colors.background} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={{ marginBottom: 24 }}>
      <Text
        style={{
          fontFamily: 'Inter_600SemiBold',
          fontSize: 10,
          letterSpacing: 2,
          color: colors.mutedForeground,
          marginBottom: 10,
        }}
      >
        {label.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1 },
    scroll: { paddingHorizontal: 20 },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    backBtn: {
      backgroundColor: colors.foreground,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    savedLabel: {
      fontFamily: 'Inter_400Regular',
      fontSize: 10,
      color: colors.mutedForeground,
      letterSpacing: 0.5,
    },
    titleBlock: { marginBottom: 24 },
    crumb: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 9,
      letterSpacing: 1.8,
      color: colors.mutedForeground,
      marginBottom: 6,
    },
    title: {
      fontFamily: 'Inter_700Bold',
      fontSize: 28,
      color: colors.foreground,
      letterSpacing: -0.5,
      marginBottom: 4,
    },
    subtitle: {
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      color: colors.mutedForeground,
    },
    topicsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    topicChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    topicChipDim: { opacity: 0.4 },
    topicChipText: {
      fontFamily: 'Inter_500Medium',
      fontSize: 12,
      color: colors.foreground,
    },
    topicDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.accent,
    },
    deckGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    deckBtn: {
      width: '30.5%',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      padding: 12,
      alignItems: 'flex-start',
    },
    deckBtnActive: {
      backgroundColor: colors.foreground,
      borderColor: colors.foreground,
    },
    deckBtnDisabled: { opacity: 0.35 },
    deckBtnLabel: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
      color: colors.foreground,
      marginBottom: 2,
    },
    deckBtnLabelActive: { color: colors.background },
    deckBtnCount: {
      fontFamily: 'Inter_400Regular',
      fontSize: 10,
      color: colors.mutedForeground,
    },
    deckBtnCountActive: { color: colors.background + 'aa' },
    fieldsStack: {
      gap: 4,
    },
    fieldRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    fieldLabel: {
      fontFamily: 'Inter_500Medium',
      fontSize: 13,
      color: colors.foreground,
    },
    fieldSubLabel: {
      fontFamily: 'Inter_400Regular',
      fontSize: 10,
      color: colors.mutedForeground,
      marginTop: 1,
    },
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 4,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetsGrid: {
      gap: 4,
    },
    presetBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingHorizontal: 14,
      paddingVertical: 11,
    },
    presetNum: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
      color: colors.accent,
      letterSpacing: 1,
      width: 22,
    },
    presetName: {
      fontFamily: 'Inter_500Medium',
      fontSize: 13,
      color: colors.foreground,
    },
    actionBar: {
      paddingTop: 12,
      paddingHorizontal: 20,
      borderTopWidth: 1,
      backgroundColor: colors.background,
    },
    startBtn: {
      backgroundColor: colors.foreground,
      borderRadius: colors.radius,
      paddingVertical: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    startBtnDisabled: {
      opacity: 0.3,
    },
    startBtnText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.background,
      letterSpacing: 0.3,
    },
  });
}
