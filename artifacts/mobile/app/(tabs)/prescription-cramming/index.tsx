import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CARDS, SUBJECTS, cardsBySubject } from '@/lib/content';

export default function PrescriptionCrammingIndex() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  const filteredCards = useMemo(() => {
    const term = query.trim().toLowerCase();
    return CARDS.filter((card) => {
      if (term.length === 0) return false;
      const haystack = [
        card.condition,
        card.topic,
        ...card.tags,
        ...card.prescriptions.flatMap((p) => [
          p.drug,
          p.dose,
          p.route,
          p.frequency,
          p.duration ?? '',
        ]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    }).slice(0, 6);
  }, [query]);

  const s = makeStyles(colors);

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingTop: topInset + 12, paddingBottom: bottomInset + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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

        <View style={s.titleBlock}>
          <Text style={s.crumb}>PHARMACOLOGY / PRESCRIPTION CRAMMING</Text>
          <Text style={s.title}>Systems</Text>
          <Text style={s.subtitle}>
            Choose a system, then set the fields you want hidden.
          </Text>
        </View>

        {/* Subject grid — 2 columns, badge on its own row to prevent overflow */}
        <View style={s.grid}>
          {SUBJECTS.map((subject) => {
            const hasCards = cardsBySubject(subject.slug).length > 0;
            return (
              <Pressable
                key={subject.slug}
                style={({ pressed }) => [
                  s.subjectCard,
                  !hasCards && s.subjectCardDisabled,
                  { opacity: hasCards && pressed ? 0.7 : 1 },
                ]}
                onPress={
                  hasCards
                    ? () =>
                        router.push({
                          pathname: '/prescription-cramming/[subject]',
                          params: { subject: subject.slug },
                        })
                    : undefined
                }
                disabled={!hasCards}
              >
                {/* Status badge — top-right, own row avoids overflow */}
                <View style={s.cardTopRow}>
                  {hasCards ? (
                    <View style={[s.statusBadge, {
                      backgroundColor: colors.accent + '20',
                      borderColor: colors.accent + '50',
                    }]}>
                      <Text style={[s.statusBadgeText, { color: colors.accent }]}>OPEN</Text>
                    </View>
                  ) : (
                    <View style={[s.statusBadge, {
                      backgroundColor: colors.border,
                      borderColor: colors.border,
                    }]}>
                      <Text style={[s.statusBadgeText, { color: colors.mutedForeground }]}>SOON</Text>
                    </View>
                  )}
                </View>

                <Text style={s.subjectName}>{subject.name}</Text>
                <Text style={s.subjectDesc}>
                  {hasCards ? `${subject.topics.length} topics` : 'Coming later'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Search */}
        <View style={s.searchSection}>
          <Text style={s.searchLabel}>SEARCH</Text>
          <View style={s.inputRow}>
            <Feather
              name="search"
              size={15}
              color={colors.mutedForeground}
            />
            <TextInput
              style={s.input}
              value={query}
              onChangeText={setQuery}
              placeholder="Condition, drug, route, dose…"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Feather name="x" size={15} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>

          {query.length > 0 && filteredCards.length === 0 && (
            <View style={s.emptySearch}>
              <Text style={s.emptySearchText}>
                No results. Try a different term.
              </Text>
            </View>
          )}

          {filteredCards.map((card) => {
            const subject = SUBJECTS.find((s) => s.slug === card.subject);
            const p = card.prescriptions[0];
            return (
              <Pressable
                key={card.id}
                style={({ pressed }) => [
                  s.searchResult,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() =>
                  router.push({
                    pathname: '/prescription-cramming/[subject]',
                    params: { subject: card.subject },
                  })
                }
              >
                <Text style={s.resultCondition}>{card.condition}</Text>
                <Text style={s.resultMeta}>
                  {subject?.name} / {card.topic}
                </Text>
                <Text style={s.resultDrug}>
                  {p.drug} · {p.route} · {p.frequency}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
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
      paddingHorizontal: 14,
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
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
      fontSize: 30,
      color: colors.foreground,
      letterSpacing: -0.5,
      marginBottom: 6,
    },
    subtitle: {
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 18,
    },
    // ─── Grid ────────────────────────────────────────────────────────────────
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 28,
    },
    subjectCard: {
      // Two columns with 8px gap: (100% - 8) / 2
      width: '48.5%',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      padding: 12,
    },
    subjectCardDisabled: { opacity: 0.4 },
    cardTopRow: {
      flexDirection: 'row',
      marginBottom: 8,
    },
    statusBadge: {
      borderWidth: 1,
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    statusBadgeText: {
      fontFamily: 'Inter_700Bold',
      fontSize: 8,
      letterSpacing: 1.5,
    },
    subjectName: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 13,
      color: colors.foreground,
      lineHeight: 18,
      marginBottom: 4,
    },
    subjectDesc: {
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
      color: colors.mutedForeground,
    },
    // ─── Search ──────────────────────────────────────────────────────────────
    searchSection: { gap: 0 },
    searchLabel: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 10,
      letterSpacing: 2,
      color: colors.mutedForeground,
      marginBottom: 10,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 8,
      marginBottom: 8,
    },
    input: {
      flex: 1,
      fontFamily: 'Inter_400Regular',
      fontSize: 14,
      color: colors.foreground,
      padding: 0,
    },
    emptySearch: { paddingVertical: 16, alignItems: 'center' },
    emptySearchText: {
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      color: colors.mutedForeground,
    },
    searchResult: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      padding: 14,
      marginBottom: 6,
      gap: 3,
    },
    resultCondition: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.foreground,
    },
    resultMeta: {
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
      color: colors.mutedForeground,
    },
    resultDrug: {
      fontFamily: 'Inter_500Medium',
      fontSize: 11,
      color: colors.mutedForeground,
    },
  });
}
