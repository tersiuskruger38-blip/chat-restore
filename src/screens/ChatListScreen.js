import React, { useState, useCallback } from 'react';
import { View, FlatList, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ChatListItem from '../components/ChatListItem';
import { getAllChats, deleteChat } from '../database/db';
import { colors, fontSize, spacing } from '../theme';

export default function ChatListScreen({ navigation }) {
  const [chats, setChats] = useState([]);

  const loadChats = useCallback(async () => {
    const data = await getAllChats();
    setChats(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadChats();
    }, [loadChats])
  );

  function handlePress(chat) {
    navigation.navigate('ChatView', {
      chatId: chat.id,
      contactName: chat.contact_name,
      myName: chat.my_name,
    });
  }

  function handleLongPress(chat) {
    Alert.alert(
      'Delete Chat',
      `Delete "${chat.contact_name}" chat? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteChat(chat.id);
            loadChats();
          },
        },
      ]
    );
  }

  if (chats.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="chatbubble-ellipses-outline" size={64} color={colors.textSecondary} />
        <Text style={styles.emptyTitle}>No chats yet</Text>
        <Text style={styles.emptyText}>Import a WhatsApp exported chat to get started</Text>
        <TouchableOpacity
          style={styles.importBtn}
          onPress={() => navigation.navigate('Import')}
        >
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.importBtnText}>Import Chat</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={chats}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <ChatListItem
            chat={item}
            onPress={() => handlePress(item)}
            onLongPress={() => handleLongPress(item)}
          />
        )}
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('Import')}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.listBackground },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.listBackground,
    padding: spacing.xl,
  },
  emptyTitle: { fontSize: fontSize.xl, fontWeight: '600', color: colors.textPrimary, marginTop: spacing.md },
  emptyText: { fontSize: fontSize.md, color: colors.textSecondary, marginTop: spacing.sm, textAlign: 'center' },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.headerDark,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 28,
    marginTop: spacing.xl,
    gap: 8,
  },
  importBtnText: { fontSize: fontSize.lg, color: '#fff', fontWeight: '600' },
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.fabGreen,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
});
