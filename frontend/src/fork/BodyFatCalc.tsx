/**
 * VeloTrack fork: in the Log measurements sheet, estimate body fat with the
 * US Navy method and fill the Body fat field. Neck / waist / hips come from
 * what's typed in the sheet, else the latest logged reading. Sex and height
 * are remembered on this device (Ischys has no profile fields for them).
 */
import { Storage } from 'expo-sqlite/kv-store';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { MeasurementRow } from '../data/measurementsRepo';
import { lengthUnitFor, toCanonical, toDisplay, type MetricId, type UnitPrefs } from '../domain/measurements';
import { color, font, themed, withAlpha } from '../theme/tokens';
import { useThemed } from '../theme/ThemeProvider';
import { missingFor, navyBodyFat, type Sex } from './bodyFat';

const SEX_KEY = 'fork.bodyFat.sex';
const HEIGHT_KEY = 'fork.bodyFat.heightCm';

const read = (k: string) => {
  try {
    return Storage.getItemSync(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    Storage.setItemSync(k, v);
  } catch {
    // not remembered; still works this time
  }
};

type Props = {
  draft: Partial<Record<MetricId, string>>;
  latest: Map<MetricId, MeasurementRow>;
  prefs: UnitPrefs;
  onFill: (bodyFatText: string) => void;
};

export function BodyFatCalc({ draft, latest, prefs, onFill }: Props) {
  useThemed();
  const lengthUnit = lengthUnitFor(prefs);
  const [sex, setSex] = useState<Sex>(() => (read(SEX_KEY) === 'female' ? 'female' : 'male'));
  const [heightText, setHeightText] = useState(() => {
    const cm = Number(read(HEIGHT_KEY));
    return cm > 0 ? String(toDisplay(cm, 'waist', prefs).value) : '';
  });

  /** Typed value in the sheet, else the latest reading, in cm. */
  const cmOf = (metric: MetricId): { cm: number | null; typed: boolean } => {
    const raw = draft[metric];
    if (raw && raw.trim()) return { cm: toCanonical(raw, metric, prefs), typed: true };
    return { cm: latest.get(metric)?.value ?? null, typed: false };
  };
  const neck = cmOf('neck');
  const waist = cmOf('waist');
  const hips = cmOf('hips');
  const heightCm = heightText.trim() ? toCanonical(heightText, 'waist', prefs) : null;

  const input = {
    sex,
    heightCm: heightCm ?? 0,
    neckCm: neck.cm ?? 0,
    waistCm: waist.cm ?? 0,
    hipsCm: hips.cm,
  };
  const result = navyBodyFat(input);
  const missing = missingFor(input);
  const fromLog = [neck, waist, ...(sex === 'female' ? [hips] : [])].some((m) => m.cm != null && !m.typed);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Estimate body fat (US Navy)</Text>
      <View style={styles.row}>
        {(['male', 'female'] as const).map((s) => (
          <Pressable
            key={s}
            style={[styles.chip, sex === s && styles.chipOn]}
            onPress={() => {
              setSex(s);
              write(SEX_KEY, s);
            }}
          >
            <Text style={[styles.chipText, sex === s && styles.chipTextOn]}>{s === 'male' ? 'Male' : 'Female'}</Text>
          </Pressable>
        ))}
        <View style={styles.heightBox}>
          <TextInput
            value={heightText}
            onChangeText={(t) => {
              setHeightText(t);
              const cm = toCanonical(t, 'waist', prefs);
              if (cm && cm > 0) write(HEIGHT_KEY, String(cm));
            }}
            keyboardType="decimal-pad"
            placeholder="Height"
            placeholderTextColor={color.text3}
            style={styles.heightInput}
          />
          <Text style={styles.unit}>{lengthUnit}</Text>
        </View>
      </View>
      {result != null ? (
        <Pressable style={styles.button} onPress={() => onFill(String(result))} accessibilityRole="button">
          <Text style={styles.buttonText}>Fill body fat: {result}%</Text>
        </Pressable>
      ) : (
        <Text style={styles.hint}>
          {missing.length ? `Needs ${missing.join(', ')}.` : 'Those measurements don’t give a sensible estimate.'}
        </Text>
      )}
      <Text style={styles.hint}>
        Uses neck, waist{sex === 'female' ? ', hips' : ''} and height
        {fromLog ? '; blank fields use your latest logged reading' : ''}. Waist at the navel
        {sex === 'female' ? ' (narrowest point for women), hips at the widest' : ''}. Usually within ±3–4%.
      </Text>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: {
      backgroundColor: color.surface2,
      borderRadius: 12,
      padding: 12,
      gap: 10,
      marginTop: 8,
      marginBottom: 12,
    },
    title: { fontFamily: font.titleSemi, fontSize: 14, color: color.text1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    chip: { backgroundColor: color.surface3, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
    chipOn: { backgroundColor: withAlpha(color.accent, 0.2) },
    chipText: { fontFamily: font.bodyMedium, fontSize: 13, color: color.text2 },
    chipTextOn: { color: color.accent },
    heightBox: {
      marginLeft: 'auto',
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: color.surface1,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: 10,
      paddingHorizontal: 10,
    },
    heightInput: { width: 70, paddingVertical: 8, fontFamily: font.monoMedium, fontSize: 14, color: color.text1 },
    unit: { fontFamily: font.monoRegular, fontSize: 12, color: color.text3 },
    button: { backgroundColor: color.accent, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
    buttonText: { fontFamily: font.titleSemi, fontSize: 14, color: color.accentFg },
    hint: { fontFamily: font.bodyRegular, fontSize: 11, lineHeight: 16, color: color.text3 },
  }),
);
