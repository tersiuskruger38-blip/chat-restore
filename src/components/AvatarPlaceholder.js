import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export const AVATAR_COLORS = [
  '#00A884', '#53BDEB', '#FF7B67', '#FFB03A',
  '#D65CDB', '#FD4D7B', '#7B91F5', '#E47F6A',
];

export function hashName(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

export default function AvatarPlaceholder({ name, size = 50 }) {
  const color = AVATAR_COLORS[hashName(name || '?') % AVATAR_COLORS.length];
  const initial = (name || '?')[0].toUpperCase();

  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#FFFFFF', fontWeight: '600' },
});
