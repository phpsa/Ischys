/** VeloTrack fork: Exercise → About: this exercise's bar weight. */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { toDisplay, toKg } from '../domain/units';
import { useWeightUnit } from '../lib/weightUnit';
import { color, font, themed, withAlpha } from '../theme/tokens';
import { useThemed } from '../theme/ThemeProvider';
import { getExerciseBarKg, setExerciseBarKg } from './exerciseBar';

const PRESETS_KG = [25, 20, 15, 10];

export function ExerciseBarCard({ exerciseId }: { exerciseId: string }) {
  useThemed();
  const unit = useWeightUnit();
  const [kg, setKg] = useState<number | null>(() => getExerciseBarKg(exerciseId));
  const show = (v: number) => Math.round((toDisplay(v, unit) ?? v) * 100) / 100;
  const isPreset = kg != null && PRESETS_KG.includes(kg);
  const [custom, setCustom] = useState(() => (kg != null && !isPreset ? String(show(kg)) : ''));

  const choose = (v: number | null) => {
    setKg(v);
    setExerciseBarKg(exerciseId, v);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Bar weight</Text>
      <Text style={styles.hint}>For the plate calculator and warm-ups on this exercise.</Text>
      <View style={styles.chips}>
        <Pressable style={[styles.chip, kg == null && styles.chipOn]} onPress={() => choose(null)}>
          <Text style={[styles.chipText, kg == null && styles.chipTextOn]}>Gym bar</Text>
        </Pressable>
        {PRESETS_KG.map((p) => (
          <Pressable key={p} style={[styles.chip, kg === p && styles.chipOn]} onPress={() => choose(p)}>
            <Text style={[styles.chipText, kg === p && styles.chipTextOn]}>
              {show(p)} {unit}
            </Text>
          </Pressable>
        ))}
        <View style={[styles.customBox, kg != null && !isPreset && styles.chipOn]}>
          <TextInput
            value={custom}
            onChangeText={(t) => {
              setCustom(t);
              const n = Number(t.replace(',', '.'));
              if (Number.isFinite(n) && n > 0) choose(toKg(n, unit) ?? n);
            }}
            keyboardType="decimal-pad"
            placeholder="Custom"
            placeholderTextColor={color.text3}
            style={styles.customInput}
          />
          <Text style={styles.chipText}>{unit}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: {
      backgroundColor: color.surface1,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: 14,
      padding: 14,
      gap: 6,
      marginBottom: 16,
    },
    title: { fontFamily: font.titleSemi, fontSize: 14, color: color.text1 },
    hint: { fontFamily: font.bodyRegular, fontSize: 12, color: color.text3 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
    chip: { backgroundColor: color.surface2, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
    chipOn: { backgroundColor: withAlpha(color.accent, 0.2) },
    chipText: { fontFamily: font.monoMedium, fontSize: 12, color: color.text2 },
    chipTextOn: { color: color.accent },
    customBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: color.surface2,
      borderRadius: 16,
      paddingHorizontal: 12,
      gap: 4,
    },
    customInput: { width: 56, paddingVertical: 6, fontFamily: font.monoMedium, fontSize: 12, color: color.text1 },
  }),
);
