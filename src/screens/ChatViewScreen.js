import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View, FlatList, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import MessageBubble from '../components/MessageBubble';
import MediaBubble from '../components/MediaBubble';
import VoiceNoteBubble from '../components/VoiceNoteBubble';
import DateSeparator from '../components/DateSeparator';
import SystemMessage from '../components/SystemMessage';
import { getMessagesPaginated, getChatIsGroup, searchMessages } from '../database/db';
import { colors } from '../theme';

const PAGE_SIZE = 200;

function buildListData(messages) {
  const items = [];
  let lastDate = null;
  for (const msg of messages) {
    const msgDate = new Date(msg.date).toDateString();
    if (msgDate !== lastDate) {
      items.push({ type: 'date', date: msg.date, id: `sep-${msgDate}-${msg.id}` });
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
  const { chatId } = route.params;
  const [data, setData] = useState([]);
  const [isGroup, setIsGroup] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const offsetRef = useRef(0);
  const flatListRef = useRef(null);
  const searchTimerRef = useRef(null);

  const loadInitial = useCallback(async () => {
    offsetRef.current = 0;
    const [msgs, group] = await Promise.all([
      getMessagesPaginated(chatId, PAGE_SIZE, 0),
      getChatIsGroup(chatId),
    ]);
    setIsGroup(group);
    // msgs are in DESC order from DB, keep them that way for inverted FlatList
    setData(buildListData(msgs));
    setHasMore(msgs.length === PAGE_SIZE);
    offsetRef.current = msgs.length;
  }, [chatId]);

  useFocusEffect(
    useCallback(() => {
      if (!isSearching) loadInitial();
    }, [loadInitial, isSearching])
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

  async function loadMore() {
    if (loadingMore || !hasMore || isSearching) return;
    setLoadingMore(true);
    const msgs = await getMessagesPaginated(chatId, PAGE_SIZE, offsetRef.current);
    if (msgs.length < PAGE_SIZE) setHasMore(false);
    if (msgs.length > 0) {
      setData(prev => [...prev, ...buildListData(msgs)]);
      offsetRef.current += msgs.length;
    }
    setLoadingMore(false);
  }

  function handleSearch(query) {
    setSearchQuery(query);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    if (!query.trim()) {
      setIsSearching(false);
      loadInitial();
      return;
    }

    setIsSearching(true);
    searchTimerRef.current = setTimeout(async () => {
      const results = await searchMessages(chatId, query);
      setData(buildListData(results.reverse()));
      setHasMore(false);
    }, 300);
  }

  const renderItem = useCallback(({ item }) => {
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
  }, [isGroup]);

  const ListFooter = useMemo(() => (
    loadingMore ? (
      <View style={styles.loadingMore}>
        <ActivityIndicator size="small" color={colors.headerDark} />
      </View>
    ) : null
  ), [loadingMore]);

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
        inverted
        initialNumToRender={30}
        maxToRenderPerBatch={20}
        windowSize={11}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={ListFooter}
        removeClippedSubviews
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.chatBackground },
  list: { flex: 1 },
  listContent: { paddingVertical: 8 },
  loadingMore: { padding: 16, alignItems: 'center' },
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
