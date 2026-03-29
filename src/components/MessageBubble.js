import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Linking } from 'react-native';
import { useTheme } from '../ThemeContext';
import { AVATAR_COLORS, hashName } from './AvatarPlaceholder';

const DELETED_PATTERNS = [
  'this message was deleted',
  'you deleted this message',
  '\u200Ethis message was deleted',
  'this message was deleted.',
];

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

function isDeletedMessage(text) {
  if (!text) return false;
  const lower = text.trim().toLowerCase();
  return DELETED_PATTERNS.some(p => lower === p || lower === `\u200E${p}`);
}

function isSafeUrl(url) {
  return /^https?:\/\//i.test(url);
}

function renderMessageText(text, messageStyle, linkStyle) {
  const parts = text.split(URL_REGEX);
  if (parts.length === 1) {
    return <Text style={messageStyle}>{text}</Text>;
  }
  return (
    <Text style={messageStyle}>
      {parts.map((part, i) => {
        if (URL_REGEX.test(part)) {
          URL_REGEX.lastIndex = 0;
          if (!isSafeUrl(part)) return part;
          return (
            <Text
              key={i}
              style={linkStyle}
              onPress={() => Linking.openURL(part)}
            >
              {part}
            </Text>
          );
        }
        return part;
      })}
    </Text>
  );
}

export default function MessageBubble({ message, isMe, author, timestamp, showAuthor, isGroup }) {
  const { colors, fontSize } = useTheme();
  const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const deleted = isDeletedMessage(message);
  const authorColor = author ? AVATAR_COLORS[hashName(author) % AVATAR_COLORS.length] : colors.headerLight;

  const styles = useMemo(() => StyleSheet.create({
    row: { paddingHorizontal: 10, marginVertical: 1 },
    rowMe: { alignItems: 'flex-end' },
    rowOther: { alignItems: 'flex-start' },
    bubbleWrapper: { flexDirection: 'row', alignItems: 'flex-end' },
    bubbleWrapperMe: { flexDirection: 'row-reverse' },
    tail: { width: 8, height: 12 },
    bubble: {
      maxWidth: '78%',
      paddingHorizontal: 9,
      paddingTop: 6,
      paddingBottom: 4,
      borderRadius: 7.5,
      elevation: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08,
      shadowRadius: 1,
    },
    bubbleMe: {
      backgroundColor: colors.bubbleMe,
      borderBottomRightRadius: 2,
      marginRight: -2,
    },
    bubbleOther: {
      backgroundColor: colors.bubbleOther,
      borderBottomLeftRadius: 2,
      marginLeft: -2,
    },
    groupBorder: {
      borderLeftWidth: 3,
      paddingLeft: 7,
    },
    bubbleDeleted: { opacity: 0.7 },
    author: { fontSize: fontSize.sm, fontWeight: '600', marginBottom: 2 },
    messageRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' },
    message: { fontSize: 16, color: colors.textPrimary, lineHeight: 21 },
    deletedText: { fontSize: 16, color: '#8696A0', fontStyle: 'italic', lineHeight: 21 },
    link: { color: '#027EB5', textDecorationLine: 'underline' },
    time: { fontSize: 11, color: colors.textTime, marginLeft: 8, marginBottom: 1 },
  }), [colors]);

  return (
    <View style={[styles.row, isMe ? styles.rowMe : styles.rowOther]}>
      <View style={[styles.bubbleWrapper, isMe && styles.bubbleWrapperMe]}>
        <View style={[
          styles.bubble,
          isMe ? styles.bubbleMe : styles.bubbleOther,
          !isMe && isGroup && author && styles.groupBorder,
          !isMe && isGroup && author && { borderLeftColor: authorColor },
          deleted && styles.bubbleDeleted,
        ]}>
          {showAuthor && !isMe && author && (
            <Text style={[styles.author, { color: authorColor }]}>{author}</Text>
          )}
          {deleted ? (
            <View style={styles.messageRow}>
              <Text style={styles.deletedText}>{message}</Text>
              <Text style={styles.time}>{time}</Text>
            </View>
          ) : (
            <View style={styles.messageRow}>
              {renderMessageText(message, styles.message, styles.link)}
              <Text style={styles.time}>{time}</Text>
            </View>
          )}
        </View>
        <View style={[styles.tail, { borderBottomColor: isMe ? colors.bubbleMe : colors.bubbleOther }]} />
      </View>
    </View>
  );
}
