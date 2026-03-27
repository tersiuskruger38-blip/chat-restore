import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function DateSeparator({ date }) {
  const formatted = new Date(date).toLocaleDateString(undefined, {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  return (
    <View style={styles.container}>
      <View style={styles.pill}>
        <Text style={styles.text}>{formatted}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', marginVertical: 8 },
  pill: {
    backgroundColor: '#E1F3FB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  text: { fontSize: 12, color: '#667781' },
});
