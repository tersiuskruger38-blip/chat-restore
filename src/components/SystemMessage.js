import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../ThemeContext';

export default function SystemMessage({ text }) {
  const { colors } = useTheme();

  const styles = useMemo(() => StyleSheet.create({
    container: { alignItems: 'center', marginVertical: 4, paddingHorizontal: 40 },
    bubble: {
      backgroundColor: colors.bubbleSystem,
      borderRadius: 7.5,
      paddingHorizontal: 12,
      paddingVertical: 6,
      elevation: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 1,
    },
    text: { fontSize: 12.5, color: colors.textSecondary, textAlign: 'center', fontStyle: 'italic' },
  }), [colors]);

  return (
    <View style={styles.container}>
      <View style={styles.bubble}>
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}
