import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme';

export default function SystemMessage({ text }) {
  return (
    <View style={styles.container}>
      <View style={styles.bubble}>
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', marginVertical: 4, paddingHorizontal: 40 },
  bubble: {
    backgroundColor: colors.bubbleSystem,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  text: { fontSize: 12, color: '#667781', textAlign: 'center', fontStyle: 'italic' },
});
