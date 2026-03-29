import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AvatarPlaceholder from './AvatarPlaceholder';
import { useTheme } from '../ThemeContext';

export default function ChatListItem({ chat, onPress, onLongPress }) {
  const { colors, fontSize, spacing } = useTheme();
  const lastDate = chat.last_message_date
    ? new Date(chat.last_message_date).toLocaleDateString([], { month: 'short', day: 'numeric' })
    : '';

  const styles = useMemo(() => StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
      backgroundColor: colors.listBackground,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.listDivider,
    },
    content: { flex: 1, marginLeft: 12 },
    topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    name: { fontSize: fontSize.lg, fontWeight: '500', color: colors.textPrimary, flex: 1, marginRight: 8 },
    date: { fontSize: fontSize.xs, color: colors.textSecondary },
    bottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
    preview: { fontSize: fontSize.sm, color: colors.textSecondary, flex: 1, marginRight: 8 },
    badge: {
      backgroundColor: colors.accent,
      borderRadius: 10,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { fontSize: 11, color: '#fff', fontWeight: '600' },
  }), [colors]);

  return (
    <TouchableOpacity onPress={onPress} onLongPress={onLongPress} style={styles.container}>
      <AvatarPlaceholder name={chat.contact_name} size={50} />
      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.name} numberOfLines={1}>{chat.contact_name}</Text>
          <Text style={styles.date}>{lastDate}</Text>
        </View>
        <View style={styles.bottomRow}>
          <Text style={styles.preview} numberOfLines={1}>
            {chat.last_message_text || 'No messages'}
          </Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{chat.message_count}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}
