import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../ThemeContext';

export default function DateSeparator({ date }) {
  const { colors } = useTheme();
  let formatted;
  try {
    const d = new Date(date);
    formatted = isNaN(d.getTime()) ? String(date) : d.toLocaleDateString(undefined, {
      year: 'numeric', month: 'long', day: 'numeric',
    });
  } catch {
    formatted = String(date);
  }

  const styles = useMemo(() => StyleSheet.create({
    container: { alignItems: 'center', marginVertical: 8 },
    pill: {
      backgroundColor: colors.bubbleSystem,
      borderRadius: 7.5,
      paddingHorizontal: 12,
      paddingVertical: 5,
      elevation: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 1,
    },
    text: { fontSize: 12.5, color: colors.textSecondary, fontWeight: '500' },
  }), [colors]);

  return (
    <View style={styles.container}>
      <View style={styles.pill}>
        <Text style={styles.text}>{formatted}</Text>
      </View>
    </View>
  );
}
