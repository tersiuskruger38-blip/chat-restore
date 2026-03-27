import React, { useState, useCallback, useRef } from 'react';
import {
  View, FlatList, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import MessageBubble from '../components/MessageBubble';
import MediaBubble from '../components/MediaBubble';
import VoiceNoteBubble from '../components/VoiceNoteBubble';
import DateSeparator from '../components/DateSeparator';
import SystemMessage from '../components/SystemMessage';
import { getMessages, searchMessages } from '../database/db';
import { colors, spacing } from '../theme';

function buildListData(messages) {
  const items = [];
  let lastDate = null;
  for (const msg of messages) {
    const msgDate = new Date(msg.date).toDateString();
    if (msgDate !== lastDate) {
      items.push({ type: 'date', date: msg.date, id: `sep-${msgDate}` });
      lastDate = msgDate;
    }
    if (msg.is_system) {
      items.push({ type: 'system', ...msg, id: `msg-${msg.id}` });
    } else if (msg.media_type === 'voice') {
      items.push({ type: 'voice', ...msg, id: `msg-${msg.id}` });
    } else if (msg.media_type && msg.media_path) {
      items.push({ type: 'media', ...msg, id: `msg-${msg.id}` });
    } else {
      items.push({ type: 'message', ...msg, id: `msg-${msg.id}` });
    }
  }
  return items;
}

export default function ChatViewScreen({ route, navigation }) {
  const { chatId, contactName } = route.params;
  const [data, setData] = useState([]);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const flatListRef = useRef(null);

  const loadMessages = useCallback(async () => {
    const msgs = await getMessages(chatId);
    setData(buildListData(msgs));
  }, [chatId]);

  useFocusEffect(
    useCallback(() => {
      loadMessages();
    }, [loadMessages])
  );

  React.useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={() => setSearchVisible(v => !v)} style={{ marginRight: 8 }}>
          <Ionicons name="search" size={22} color="#fff" />
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  async function handleSearch(query) {
    setSearchQuery(query);
    if (!query.trim()) {
      loadMessages();
      return;
    }
    const results = await searchMessages(chatId, query);
    setData(buildListData(results));
  }

  // Determine if we should show author (for group chats - multiple senders)
  const uniqueAuthors = new Set(data.filter(d => d.type === 'message' && d.author).map(d => d.author));
  const isGroup = uniqueAuthors.size > 2;

  function renderItem({ item }) {
    switch (item.type) {
      case 'date':
        return <DateSeparator date={item.date} />;
      case 'system':
        return <SystemMessage text={item.message} />;
      case 'voice':
        return (
          <VoiceNoteBubble
            mediaPath={item.media_path}
            isMe={!!item.is_me}
            timestamp={item.date}
          />
        );
      case 'media':
        return (
          <MediaBubble
            mediaPath={item.media_path}
            mediaType={item.media_type}
            isMe={!!item.is_me}
            timestamp={item.date}
            message={item.message}
          />
        );
      case 'message':
        return (
          <MessageBubble
            message={item.message}
            isMe={!!item.is_me}
            author={item.author}
            timestamp={item.date}
            showAuthor={isGroup}
          />
        );
      default:
        return null;
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {searchVisible && (
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search messages..."
            value={searchQuery}
            onChangeText={handleSearch}
            autoFocus
            placeholderTextColor={colors.textSecondary}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>
      )}
      <FlatList
        ref={flatListRef}
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() => {
          if (!searchQuery) {
            flatListRef.current?.scrollToEnd({ animated: false });
          }
        }}
        initialNumToRender={30}
        maxToRenderPerBatch={20}
        windowSize={15}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.chatBackground },
  list: { flex: 1 },
  listContent: { paddingVertical: 8 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.listDivider,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.textPrimary, padding: 0 },
});
