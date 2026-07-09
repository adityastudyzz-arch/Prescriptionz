import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import {
  CARDS,
  FIELD_KEYS,
  FIELD_LABELS,
  type Card,
  type FieldKey,
  type Prescription,
} from '@/lib/content';
import {
  getAllProgress,
  logReview,
  toggleFlag,
  type Rating,
} from '@/lib/progressStore';
import {
  createActiveSession,
  readActiveSession,
  writeActiveSession,
  type ActiveSession,
} from '@/lib/sessionStore';
import { useProgressContext } from '@/context/ProgressContext';
import { usePreferences } from '@/context/PreferencesContext';

function buildDeck(subject: string, deck: string): Card[] {
  const progress = getAllProgress();
  const now = Date.now();
  const all = CARDS.filter((c) => c.subject === subject);
  switch (deck) {
    case 'random':
      return [...all].sort(() => Math.random() - 0.5);
    case 'weak':
      return all.filter((c) =>
        progress[c.id]?.history.some((h) => h.result === 'again'),
      );
    case 'new':
      return all.filter(
        (c) => !progress[c.id] || progress[c.id].ease_state === 'new',
      );
    case 'revise':
      return all.filter((c) => progress[c.id]?.flags.revise_later);
    case 'exam':
      return all.filter((c) => progress[c.id]?.flags.exam_day);
    case 'continue':
      // 'continue' is handled at session boot (restored from persisted deckIds);
      // fall through to 'all' when building fresh to avoid empty deck.
      return all.filter((c) => {
        const p = progress[c.id];
        return !p || p.due_at <= now;
      });
    default:
      return all.filter((c) => {
        const p = progress[c.id];
        return !p || p.due_at <= now;
      });
  }
}

export default function SessionScreen() {
  const { subject, deck, hidden, ctx } = useLocalSearchParams<{
    subject: string;
    deck: string;
    hidden: string;
    ctx: string;
  }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { progress } = useProgressContext();
  const { autoScroll } = usePreferences();

  const hiddenSet = useMemo(
    () =>
      new Set(
        (hidden ?? '')
          .split(',')
          .filter(Boolean) as FieldKey[],
      ),
    [hidden],
  );
  const ctxNum = Number(ctx ?? '0') as 0 | 1;

  const persistedSession = readActiveSession();
  const bootSession =
    persistedSession?.subject === subject ? persistedSession : null;
  const sessionIdRef = useRef(
    `session:${subject}:${Date.now().toString() + Math.random().toString(36).substr(2, 5)}`,
  );

  const [deckIds, setDeckIds] = useState<string[]>(() =>
    bootSession?.deckIds?.length
      ? bootSession.deckIds
      : buildDeck(subject ?? '', deck ?? 'all').map((c) => c.id),
  );
  const [index, setIndex] = useState(bootSession?.index ?? 0);
  const [revealedCount, setRevealedCount] = useState(
    bootSession?.revealedCount ?? 0,
  );
  const [rated, setRated] = useState(bootSession?.rated ?? false);
  const [completed, setCompleted] = useState(
    bootSession?.completed ?? { again: 0, good: 0, easy: 0 },
  );

  const card = deckIds[index] ? CARDS.find((c) => c.id === deckIds[index]) : undefined;

  const blankSlots = useMemo(() => {
    if (!card) return [] as { presIdx: number; field: FieldKey }[];
    const slots: { presIdx: number; field: FieldKey }[] = [];
    card.prescriptions.forEach((p, i) => {
      for (const f of FIELD_KEYS) {
        if (!hiddenSet.has(f)) continue;
        const val = p[f as keyof Prescription];
        if (val == null || val === '') continue;
        slots.push({ presIdx: i, field: f });
      }
    });
    return slots;
  }, [card, hiddenSet]);

  const totalBlanks = blankSlots.length;
  const allRevealed = revealedCount >= totalBlanks || totalBlanks === 0;

  const flags = card ? progress[card.id]?.flags : undefined;
  const isExam = flags?.exam_day;

  const persistState = useCallback(
    (patch: Partial<ActiveSession> = {}) => {
      const snapshot: ActiveSession = {
        id: sessionIdRef.current,
        subject: subject ?? '',
        deck: (deck ?? 'all') as ActiveSession['deck'],
        hidden: Array.from(hiddenSet) as FieldKey[],
        ctx: ctxNum,
        index,
        revealedCount,
        rated,
        completed,
        deckIds,
        status: 'active',
        startedAt: bootSession?.startedAt ?? Date.now(),
        updatedAt: Date.now(),
        ...patch,
      };
      writeActiveSession(snapshot);
    },
    [
      subject,
      deck,
      hiddenSet,
      ctxNum,
      index,
      revealedCount,
      rated,
      completed,
      deckIds,
      bootSession?.startedAt,
    ],
  );

  useEffect(() => {
    persistState();
  }, [persistState]);

  const isSlotRevealed = (presIdx: number, field: FieldKey) => {
    const idx = blankSlots.findIndex(
      (s) => s.presIdx === presIdx && s.field === field,
    );
    return idx === -1 || idx < revealedCount;
  };

  const reveal = () => {
    if (!card || allRevealed) return;
    const next = revealedCount + 1;
    setRevealedCount(next);
    persistState({ revealedCount: next });
    Haptics.selectionAsync();

    // Auto-scroll: when the last blank of a prescription card is revealed,
    // scroll to the top of the next prescription card (if one exists and setting is on).
    if (autoScroll) {
      const justRevealed = blankSlots[next - 1];
      if (justRevealed) {
        const nextSlot = blankSlots[next];
        const isLastOfCard = !nextSlot || nextSlot.presIdx !== justRevealed.presIdx;
        const nextPresIdx = justRevealed.presIdx + 1;
        if (isLastOfCard && nextPresIdx < card.prescriptions.length) {
          setTimeout(() => {
            const y = presCardsYRef.current + (cardOffsetsRef.current[nextPresIdx] ?? 0) - 16;
            scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: true });
          }, 1500);
        }
      }
    }
  };

  const rate = (r: Rating) => {
    if (!card || rated) return;
    logReview(card.id, r, blankSlots.map((s) => s.field));
    setRated(true);
    const next = { ...completed, [r]: completed[r as keyof typeof completed] + 1 };
    setCompleted(next);
    persistState({ completed: next, rated: true });
    Haptics.impactAsync(
      r === 'easy'
        ? Haptics.ImpactFeedbackStyle.Light
        : r === 'good'
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Heavy,
    );
  };

  const next = () => {
    const nextIndex = index + 1;
    setIndex(nextIndex);
    setRevealedCount(0);
    setRated(false);
    if (nextIndex >= deckIds.length) {
      // Session is complete — mark as done so home screen clears the banner
      writeActiveSession({
        id: sessionIdRef.current,
        subject: subject ?? '',
        deck: (deck ?? 'all') as ActiveSession['deck'],
        hidden: Array.from(hiddenSet) as FieldKey[],
        ctx: ctxNum,
        index: nextIndex,
        revealedCount: 0,
        rated: false,
        completed,
        deckIds,
        status: 'done',
        startedAt: bootSession?.startedAt ?? Date.now(),
        updatedAt: Date.now(),
        completedAt: Date.now(),
      });
    } else {
      persistState({ index: nextIndex, revealedCount: 0, rated: false });
    }
    Haptics.selectionAsync();
  };

  // ── Auto-scroll refs ────────────────────────────────────────────────────────
  const scrollRef = useRef<ScrollView>(null);
  const presCardsYRef = useRef(0);
  const cardOffsetsRef = useRef<number[]>([]);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  const conditionHidden = ctxNum === 1 && !allRevealed;

  const s = makeStyles(colors);

  // Empty deck
  if (deckIds.length === 0) {
    return (
      <View
        style={[
          s.root,
          { backgroundColor: colors.background, paddingTop: topInset },
        ]}
      >
        <View style={s.centeredState}>
          <Text style={s.centeredTitle}>Empty deck</Text>
          <Text style={s.centeredSub}>
            Nothing to review here. Pick a different deck source.
          </Text>
          <Pressable
            style={({ pressed }) => [s.backLinkBtn, { opacity: pressed ? 0.7 : 1 }]}
            onPress={() => router.back()}
          >
            <Text style={s.backLinkText}>Back to subject</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Session complete
  if (index >= deckIds.length) {
    return (
      <View
        style={[
          s.root,
          { backgroundColor: colors.background, paddingTop: topInset },
        ]}
      >
        <View style={s.centeredState}>
          <Text style={[s.completedLabel, { color: colors.accent }]}>
            SESSION COMPLETE
          </Text>
          <Text style={s.centeredTitle}>All done</Text>
          <View style={s.statsRow}>
            <StatBadge label="Again" count={completed.again} color={colors.destructive} />
            <StatBadge label="Good" count={completed.good} color={colors.mutedForeground} />
            <StatBadge label="Easy" count={completed.easy} color={colors.accent} />
          </View>
          <Text style={s.centeredSub}>
            Your choices were saved for future sessions.
          </Text>
          <View style={s.completeActions}>
            <Pressable
              style={({ pressed }) => [
                s.againBtn,
                { opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={() => {
                const freshIds = buildDeck(subject ?? '', deck ?? 'all').map(
                  (c) => c.id,
                );
                setDeckIds(freshIds);
                setIndex(0);
                setRevealedCount(0);
                setRated(false);
                setCompleted({ again: 0, good: 0, easy: 0 });
                Haptics.selectionAsync();
              }}
            >
              <Text style={s.againBtnText}>Study again</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                s.doneFullBtn,
                { opacity: pressed ? 0.85 : 1 },
              ]}
              onPress={() => router.back()}
            >
              <Text style={s.doneFullBtnText}>Back to subject</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  if (!card) return null;

  const ACTION_HEIGHT = 100 + bottomInset;

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[s.header, { paddingTop: topInset + 8 }]}>
        <View style={s.headerTop}>
          <Pressable
            style={({ pressed }) => [s.backBtn, { opacity: pressed ? 0.7 : 1 }]}
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={16} color={colors.background} />
          </Pressable>
          <View style={s.progressArea}>
            <Text style={s.cardCount}>
              {index + 1} / {deckIds.length}
            </Text>
            <View style={s.progressBarBg}>
              <View
                style={[
                  s.progressBarFill,
                  {
                    width: `${((index + (rated ? 1 : 0)) / deckIds.length) * 100}%`,
                    backgroundColor: colors.accent,
                  },
                ]}
              />
            </View>
          </View>
          <Text style={s.autoSaved}>Saved</Text>
        </View>
        <Text style={s.revealCount}>
          {revealedCount} / {totalBlanks} revealed
        </Text>
      </View>

      {/* Card content */}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          s.cardScroll,
          { paddingBottom: ACTION_HEIGHT + 12 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Condition row */}
        <View style={s.conditionRow}>
          <View style={s.conditionLeft}>
            {isExam && (
              <Text style={[s.examBadge, { color: colors.amber }]}>
                ★ EXAM DAY
              </Text>
            )}
            {conditionHidden ? (
              <View style={s.conditionBlank} />
            ) : (
              <Text style={s.conditionText}>{card.condition}</Text>
            )}
            {card.clinical_context && (
              <Text style={s.clinicalCtx}>{card.clinical_context}</Text>
            )}
          </View>
          {/* Flag buttons */}
          <View style={s.flagBtns}>
            <Pressable
              style={({ pressed }) => [
                s.flagBtn,
                flags?.revise_later && {
                  backgroundColor: colors.accent + '22',
                  borderColor: colors.accent + '60',
                },
                { opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={() => {
                toggleFlag(card.id, 'revise_later');
                Haptics.selectionAsync();
              }}
            >
              <Feather
                name="star"
                size={15}
                color={
                  flags?.revise_later ? colors.accent : colors.mutedForeground
                }
              />
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                s.examFlagBtn,
                flags?.exam_day && {
                  backgroundColor: colors.amber + '22',
                  borderColor: colors.amber + '60',
                },
                { opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={() => {
                toggleFlag(card.id, 'exam_day');
                Haptics.selectionAsync();
              }}
            >
              <Text
                style={[
                  s.examFlagText,
                  flags?.exam_day
                    ? { color: colors.amber }
                    : { color: colors.mutedForeground },
                ]}
              >
                EXAM
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Prescription cards */}
        <View
          style={s.presCards}
          onLayout={(e) => { presCardsYRef.current = e.nativeEvent.layout.y; }}
        >
          {card.prescriptions.map((p, i) => (
            <PrescriptionCard
              key={i}
              p={p}
              presIdx={i}
              blankSlots={blankSlots}
              revealedCount={revealedCount}
              hiddenSet={hiddenSet}
              isExam={!!isExam}
              colors={colors}
              onCardLayout={(y) => { cardOffsetsRef.current[i] = y; }}
            />
          ))}
        </View>

        {/* Follow-up / Special notes (after all revealed) */}
        {allRevealed &&
          (card.follow_up_notes?.length || card.special_notes?.length) ? (
          <Animated.View entering={FadeInDown.duration(300)} style={s.notesGrid}>
            {card.follow_up_notes?.length ? (
              <View style={s.noteCard}>
                <Text style={[s.noteLabel, { color: colors.accent }]}>
                  FOLLOW-UP
                </Text>
                {card.follow_up_notes.map((n, i) => (
                  <Text key={i} style={s.noteItem}>
                    · {n}
                  </Text>
                ))}
              </View>
            ) : null}
            {card.special_notes?.length ? (
              <View style={s.noteCard}>
                <Text style={[s.noteLabel, { color: colors.amber }]}>
                  SPECIAL INSTRUCTIONS
                </Text>
                {card.special_notes.map((n, i) => (
                  <Text key={i} style={s.noteItem}>
                    · {n}
                  </Text>
                ))}
              </View>
            ) : null}
          </Animated.View>
        ) : null}
      </ScrollView>

      {/* Action bar */}
      <View
        style={[
          s.actionBar,
          {
            paddingBottom: bottomInset + 12,
            borderTopColor: colors.border,
            backgroundColor: colors.background,
          },
        ]}
      >
        {!allRevealed ? (
          <Pressable
            style={({ pressed }) => [
              s.revealBtn,
              { opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={reveal}
          >
            <Text style={s.revealBtnText}>Reveal next field</Text>
            <Feather name="eye" size={15} color={colors.background} />
          </Pressable>
        ) : !rated ? (
          <View style={s.rateRow}>
            <RateButton
              label="Again"
              onPress={() => rate('again')}
              style="again"
              colors={colors}
            />
            <RateButton
              label="Good"
              onPress={() => rate('good')}
              style="good"
              colors={colors}
            />
            <RateButton
              label="Easy"
              onPress={() => rate('easy')}
              style="easy"
              colors={colors}
            />
          </View>
        ) : (
          <Pressable
            style={({ pressed }) => [
              s.nextBtn,
              { opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={next}
          >
            <Text style={s.nextBtnText}>Next card</Text>
            <Feather name="arrow-right" size={15} color={colors.background} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

type ColorsType = ReturnType<typeof useColors>;

function PrescriptionCard({
  p,
  presIdx,
  blankSlots,
  revealedCount,
  hiddenSet,
  isExam,
  colors,
  onCardLayout,
}: {
  p: Prescription;
  presIdx: number;
  blankSlots: { presIdx: number; field: FieldKey }[];
  revealedCount: number;
  hiddenSet: Set<FieldKey>;
  isExam: boolean;
  colors: ColorsType;
  onCardLayout?: (y: number) => void;
}) {
  const isSlotRevealed = (field: FieldKey) => {
    const idx = blankSlots.findIndex(
      (s) => s.presIdx === presIdx && s.field === field,
    );
    return idx === -1 || idx < revealedCount;
  };

  const isBlank = (field: FieldKey) =>
    hiddenSet.has(field) && !isSlotRevealed(field);

  const rows: { key: FieldKey; label: string; value: string }[] = [
    { key: 'drug', label: 'Drug', value: p.drug },
    {
      key: 'dose',
      label: 'Dose',
      value: p.unit ? `${p.dose} ${p.unit}` : p.dose,
    },
    { key: 'route', label: 'Route', value: p.route },
    { key: 'frequency', label: 'Freq', value: p.frequency },
    ...(p.duration
      ? [{ key: 'duration' as FieldKey, label: 'Duration', value: p.duration }]
      : []),
    ...(p.instructions
      ? [
          {
            key: 'instructions' as FieldKey,
            label: 'Notes',
            value: p.instructions,
          },
        ]
      : []),
  ];

  return (
    <View
      onLayout={(e) => onCardLayout?.(e.nativeEvent.layout.y)}
      style={[
        presCardStyles.card,
        {
          backgroundColor: colors.surface,
          borderColor: isExam ? colors.amber + '50' : colors.border,
          borderLeftWidth: isExam ? 3 : 1,
          borderLeftColor: isExam ? colors.amber : colors.border,
        },
      ]}
    >
      {rows.map((row, i) => (
        <FieldRow
          key={row.key}
          label={row.label}
          value={row.value}
          blank={isBlank(row.key)}
          isLast={i === rows.length - 1}
          colors={colors}
        />
      ))}
    </View>
  );
}

const presCardStyles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 8,
  },
});

function FieldRow({
  label,
  value,
  blank,
  isLast,
  colors,
}: {
  label: string;
  value: string;
  blank: boolean;
  isLast: boolean;
  colors: ColorsType;
}) {
  return (
    <View
      style={[
        fieldRowStyles.row,
        !isLast && {
          borderBottomWidth: 1,
          borderBottomColor: colors.border + '80',
        },
      ]}
    >
      <Text style={[fieldRowStyles.label, { color: colors.mutedForeground }]}>
        {label.toUpperCase()}
      </Text>
      {blank ? (
        <View
          style={[
            fieldRowStyles.blank,
            {
              backgroundColor: colors.accent + '18',
              borderBottomColor: colors.accent + '60',
            },
          ]}
        />
      ) : (
        <Text style={[fieldRowStyles.value, { color: colors.foreground }]}>
          {value}
        </Text>
      )}
    </View>
  );
}

const fieldRowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
  },
  label: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 9,
    letterSpacing: 1.5,
    width: 60,
  },
  value: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  blank: {
    flex: 1,
    height: 22,
    borderRadius: 4,
    borderBottomWidth: 2,
  },
});

function RateButton({
  label,
  onPress,
  style,
  colors,
}: {
  label: string;
  onPress: () => void;
  style: 'again' | 'good' | 'easy';
  colors: ColorsType;
}) {
  const bg =
    style === 'easy'
      ? colors.foreground
      : style === 'good'
        ? colors.surfaceElevated
        : colors.surfaceElevated;

  const textColor =
    style === 'easy'
      ? colors.background
      : style === 'again'
        ? colors.destructive
        : colors.foreground;

  return (
    <Pressable
      style={({ pressed }) => [
        rateStyles.btn,
        { backgroundColor: bg, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
      onPress={onPress}
    >
      <Text style={[rateStyles.label, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const rateStyles = StyleSheet.create({
  btn: {
    flex: 1,
    height: 52,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    letterSpacing: 0.3,
  },
});

function StatBadge({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  const colors = useColors();
  return (
    <View style={statStyles.badge}>
      <Text style={[statStyles.count, { color }]}>{count}</Text>
      <Text style={[statStyles.label, { color: colors.mutedForeground }]}>
        {label}
      </Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  badge: { alignItems: 'center', gap: 2 },
  count: { fontFamily: 'Inter_700Bold', fontSize: 28 },
  label: { fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 1 },
});

function makeStyles(colors: ColorsType) {
  return StyleSheet.create({
    root: { flex: 1 },
    // Header
    header: {
      paddingHorizontal: 16,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 8,
    },
    backBtn: {
      backgroundColor: colors.foreground,
      borderRadius: 20,
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressArea: {
      flex: 1,
      gap: 4,
    },
    cardCount: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
      color: colors.mutedForeground,
      letterSpacing: 0.5,
    },
    progressBarBg: {
      height: 3,
      backgroundColor: colors.border,
      borderRadius: 2,
      overflow: 'hidden',
    },
    progressBarFill: {
      height: 3,
      borderRadius: 2,
    },
    autoSaved: {
      fontFamily: 'Inter_400Regular',
      fontSize: 9,
      color: colors.mutedForeground,
      letterSpacing: 0.5,
    },
    revealCount: {
      fontFamily: 'Inter_500Medium',
      fontSize: 11,
      color: colors.mutedForeground,
      letterSpacing: 0.3,
    },
    // Card scroll
    cardScroll: {
      paddingHorizontal: 16,
      paddingTop: 16,
    },
    conditionRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 12,
      gap: 8,
    },
    conditionLeft: { flex: 1, gap: 4 },
    examBadge: {
      fontFamily: 'Inter_700Bold',
      fontSize: 9,
      letterSpacing: 2,
    },
    conditionText: {
      fontFamily: 'Inter_700Bold',
      fontSize: 22,
      color: colors.foreground,
      lineHeight: 28,
      letterSpacing: -0.3,
    },
    conditionBlank: {
      height: 28,
      width: '80%',
      borderRadius: 4,
      backgroundColor: colors.accent + '18',
      borderBottomWidth: 2,
      borderBottomColor: colors.accent + '50',
    },
    clinicalCtx: {
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 18,
    },
    flagBtns: { flexDirection: 'row', gap: 6, alignItems: 'center' },
    flagBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    examFlagBtn: {
      height: 34,
      paddingHorizontal: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    examFlagText: {
      fontFamily: 'Inter_700Bold',
      fontSize: 9,
      letterSpacing: 1.5,
    },
    presCards: { gap: 0, marginBottom: 8 },
    // Notes
    notesGrid: { gap: 8, marginTop: 4 },
    noteCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      padding: 14,
      gap: 6,
    },
    noteLabel: {
      fontFamily: 'Inter_700Bold',
      fontSize: 9,
      letterSpacing: 2,
      marginBottom: 2,
    },
    noteItem: {
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      color: colors.foreground,
      lineHeight: 18,
    },
    // Action bar
    actionBar: {
      paddingTop: 10,
      paddingHorizontal: 16,
      borderTopWidth: 1,
    },
    revealBtn: {
      backgroundColor: colors.foreground,
      borderRadius: colors.radius,
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    revealBtnText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.background,
    },
    rateRow: {
      flexDirection: 'row',
      gap: 8,
    },
    nextBtn: {
      backgroundColor: colors.foreground,
      borderRadius: colors.radius,
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    nextBtnText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.background,
    },
    // States
    centeredState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 32,
      gap: 12,
    },
    completedLabel: {
      fontFamily: 'Inter_700Bold',
      fontSize: 10,
      letterSpacing: 2,
    },
    centeredTitle: {
      fontFamily: 'Inter_700Bold',
      fontSize: 26,
      color: colors.foreground,
      textAlign: 'center',
    },
    centeredSub: {
      fontFamily: 'Inter_400Regular',
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'center',
      lineHeight: 20,
    },
    statsRow: {
      flexDirection: 'row',
      gap: 32,
      marginVertical: 8,
    },
    completeActions: {
      gap: 8,
      alignSelf: 'stretch',
      marginTop: 8,
    },
    againBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingVertical: 14,
      alignItems: 'center',
    },
    againBtnText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.foreground,
    },
    doneFullBtn: {
      backgroundColor: colors.foreground,
      borderRadius: colors.radius,
      paddingVertical: 14,
      alignItems: 'center',
    },
    doneFullBtnText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.background,
    },
    backLinkBtn: {
      marginTop: 8,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: colors.radius,
      paddingVertical: 14,
      paddingHorizontal: 28,
      alignItems: 'center',
    },
    backLinkText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.foreground,
    },
  });
}
