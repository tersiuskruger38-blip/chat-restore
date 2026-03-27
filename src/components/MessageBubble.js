import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, fontSize } from '../theme';

export default function MessageBubble({ message, isMe, author, timestamp, showAuthor }) {
  const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <View style={[styles.row, isMe ? styles.rowMe : styles.rowOther]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
        {showAuthor && !isMe && author && (
          <Text style={styles.author}>{author}</Text>
        )}
        <Text style={styles.message}>{message}</Text>
        <Text style={styles.time}>{time}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 8, marginVertical: 1 },
  rowMe: { alignItems: 'flex-end' },
  rowOther: { alignItems: 'flex-start' },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 4,
    borderRadius: 8,
  },
  bubbleMe: {
    backgroundColor: colors.bubbleMe,
    borderBottomRightRadius: 0,
  },
  bubbleOther: {
    backgroundColor: colors.bubbleOther,
    borderBottomLeftRadius: 0,
  },
  author: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.headerLight,
    marginBottom: 2,
  },
  message: {
    fontSize: fontSize.md,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  time: {
    fontSize: fontSize.xs,
    color: colors.textTime,
    alignSelf: 'flex-end',
    marginTop: 2,
  },
});
