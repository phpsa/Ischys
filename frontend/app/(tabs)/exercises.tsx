/**
 * VeloTrack fork: Exercises tab. Every lift you've trained, most recent first,
 * with its top set, best e1RM and velocity summary. Tap through to the
 * exercise screen for history, charts and the VBT section.
 */
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronRightIcon, SearchIcon } from '../../src/components/icons';
import { toDisplay } from '../../src/domain/units';
import { useWeightUnit } from '../../src/lib/weightUnit';
import { color, font, themed } from '../../src/theme/tokens';
import { useThemed } from '../../src/theme/ThemeProvider';
import { loadTrainedExercises, loadVbtHistory, type TrainedExercise } from '../../src/velocity/data';
import { bestRep, isWorkingSet, lvProfile, type VbtSet } from '../../src/velocity/history';
import { getMvt } from '../../src/velocity/state';

type Vbt = { lastFastest: number; lastAt: number; sessions: number; oneRm: number | null; trendPct: number | null };

const DAY = 86_400_000;

function vbtSummary(exerciseId: string, sets: VbtSet[]): Vbt | null {
  const work = sets.filter(isWorkingSet);
  if (!work.length) return null;
  const sessions = [...new Set(work.map((s) => s.workoutId))];
  const last = work[work.length - 1];
  const lastSets = work.filter((s) => s.workoutId === last.workoutId);
  const lastFastest = Math.max(...lastSets.map(bestRep));
  // Same weight as last time, previous session: how the bar speed moved.
  const prev = [...work]
    .reverse()
    .find((s) => s.workoutId !== last.workoutId && Math.abs(s.weightKg - last.weightKg) <= 1);
  let trendPct: number | null = null;
  if (prev) {
    const prevFastest = Math.max(...work.filter((s) => s.workoutId === prev.workoutId && Math.abs(s.weightKg - last.weightKg) <= 1).map(bestRep));
    const nowFastest = Math.max(...lastSets.filter((s) => Math.abs(s.weightKg - last.weightKg) <= 1).map(bestRep));
    trendPct = Math.round(((nowFastest - prevFastest) / prevFastest) * 100);
  }
  const p = lvProfile(
    work.filter((s) => s.at > last.at - 28 * DAY),
    getMvt(exerciseId),
  );
  return { lastFastest, lastAt: last.at, sessions: sessions.length, oneRm: p?.oneRm ?? null, trendPct };
}

const date = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export default function ExercisesTab() {
  useThemed();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const unit = useWeightUnit();
  const [rows, setRows] = useState<TrainedExercise[]>([]);
  const [vbt, setVbt] = useState<Map<string, Vbt>>(new Map());
  const [q, setQ] = useState('');

  useFocusEffect(
    useCallback(() => {
      try {
        const list = loadTrainedExercises();
        setRows(list);
        const hist = loadVbtHistory(list.map((r) => r.id));
        const m = new Map<string, Vbt>();
        for (const [id, sets] of hist) {
          const s = vbtSummary(id, sets);
          if (s) m.set(id, s);
        }
        setVbt(m);
      } catch {
        setRows([]);
      }
    }, []),
  );

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? rows.filter((r) => r.name.toLowerCase().includes(needle)) : rows;
  }, [rows, q]);

  const w = (kg: number | null) => (kg == null ? '—' : `${Math.round((toDisplay(kg, unit) ?? kg) * 10) / 10} ${unit}`);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Exercises</Text>
        <Pressable onPress={() => router.push('/exercise-library?browse=1')} hitSlop={8}>
          <Text style={styles.link}>Library</Text>
        </Pressable>
      </View>
      <View style={styles.search}>
        <SearchIcon size={14} color={color.text3} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search your lifts"
          placeholderTextColor={color.text3}
          style={styles.searchInput}
        />
      </View>
      <FlatList
        data={shown}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {rows.length ? 'No matches.' : 'Lifts you log show up here, with their history and velocity.'}
          </Text>
        }
        renderItem={({ item }) => {
          const v = vbt.get(item.id);
          return (
            <Pressable style={styles.row} onPress={() => router.push(`/exercise/${item.id}`)} accessibilityRole="button">
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.meta}>
                  {date(item.lastAt)} · {item.sessions} session{item.sessions === 1 ? '' : 's'} · top {w(item.topKg)}
                  {item.bestE1rm ? ` · e1RM ${w(Math.round(item.bestE1rm))}` : ''}
                </Text>
                {v ? (
                  <Text style={styles.vbt}>
                    <Text style={styles.vbtKey}>VBT </Text>
                    {v.lastFastest.toFixed(2)} m/s
                    {v.trendPct != null ? (
                      <Text style={{ color: v.trendPct > 0 ? color.success : v.trendPct < 0 ? color.error : color.text3 }}>
                        {' '}
                        {v.trendPct > 0 ? '▲' : v.trendPct < 0 ? '▼' : '='} {Math.abs(v.trendPct)}%
                      </Text>
                    ) : null}
                    {v.oneRm ? ` · v1RM ${w(v.oneRm)}` : ''} · {v.sessions} sensor session{v.sessions === 1 ? '' : 's'}
                  </Text>
                ) : null}
              </View>
              <ChevronRightIcon size={14} color={color.text3} strokeWidth={2.2} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: color.bg },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
    title: { fontFamily: font.titleSemi, fontSize: 24, color: color.text1 },
    link: { fontFamily: font.bodyMedium, fontSize: 14, color: color.accent },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 16,
      marginBottom: 10,
      paddingHorizontal: 12,
      backgroundColor: color.surface1,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: 12,
    },
    searchInput: { flex: 1, paddingVertical: 10, fontFamily: font.bodyRegular, fontSize: 14, color: color.text1 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: color.hair,
    },
    name: { fontFamily: font.titleSemi, fontSize: 15, color: color.text1 },
    meta: { fontFamily: font.monoRegular, fontSize: 11, color: color.text2 },
    vbt: { fontFamily: font.monoRegular, fontSize: 11, color: color.text2 },
    vbtKey: { fontFamily: font.monoMedium, color: color.accent },
    empty: { fontFamily: font.bodyRegular, fontSize: 14, color: color.text3, textAlign: 'center', marginTop: 40 },
  }),
);
