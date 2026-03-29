import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, PanResponder, Dimensions, Alert,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import MessageBubble from '../components/MessageBubble';
import MediaBubble from '../components/MediaBubble';
import VoiceNoteBubble from '../components/VoiceNoteBubble';
import DateSeparator from '../components/DateSeparator';
import SystemMessage from '../components/SystemMessage';
import { getMessagesPaginated, getMessageCount, getChatIsGroup, searchMessages, getDateRange, getMessagesAroundDate, getMessageOffsetForDate } from '../database/db';
import { useTheme } from '../ThemeContext';

const PAGE_SIZE = 200;
const JUMP_WINDOW = 2000; // Larger window when jumping to a specific date
let _sepId = 0;

function buildListData(messages, skipFirstDateIfMatch = null) {
  const items = [];
  let lastDate = skipFirstDateIfMatch;
  for (const msg of messages) {
    const msgDate = safeDate(msg.date);
    if (msgDate !== lastDate) {
      items.push({ type: 'date', date: msg.date, id: `sep-${++_sepId}-${msgDate}` });
      lastDate = msgDate;
    }
    if (msg.is_system) {
      items.push({ type: 'system', ...msg, id: `msg-${msg.id}` });
    } else if (msg.media_type === 'voice' && msg.media_path) {
      items.push({ type: 'voice', ...msg, id: `msg-${msg.id}` });
    } else if (msg.media_type) {
      items.push({ type: 'media', ...msg, id: `msg-${msg.id}` });
    } else {
      items.push({ type: 'message', ...msg, id: `msg-${msg.id}` });
    }
  }
  return items;
}

function safeDate(dateStr) {
  if (!dateStr) return 'Unknown date';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? 'Unknown date' : d.toDateString();
}

export default function ChatViewScreen({ route, navigation }) {
  const { chatId } = route.params;
  const { colors } = useTheme();
  const mountedRef = useRef(true);
  const [data, setData] = useState([]);
  const [isGroup, setIsGroup] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [floatingDate, setFloatingDate] = useState(null);
  const floatingDateRef = useRef(null);
  const lastLoadedDateRef = useRef(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateRange, setDateRange] = useState({ min: null, max: null });
  const [totalMessages, setTotalMessages] = useState(0);
  const [viewFromOldest, setViewFromOldest] = useState(false);
  const [scrubberVisible, setScrubberVisible] = useState(false);
  const [scrubberLabel, setScrubberLabel] = useState('');
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const offsetRef = useRef(0);
  const flatListRef = useRef(null);
  const searchTimerRef = useRef(null);
  const listHeightRef = useRef(Dimensions.get('window').height);
  const contentHeightRef = useRef(0);
  const isJumpedRef = useRef(false); // Track if we've jumped away from default view
  const dateRangeRef = useRef({ min: null, max: null });

  const loadInitial = useCallback(async () => {
    try {
    offsetRef.current = 0;
    isJumpedRef.current = false;
    setShowJumpToLatest(false);
    const [msgs, group, range, count] = await Promise.all([
      getMessagesPaginated(chatId, PAGE_SIZE, 0),
      getChatIsGroup(chatId),
      getDateRange(chatId),
      getMessageCount(chatId),
    ]);
    setIsGroup(group);
    setDateRange({ min: range.minDate, max: range.maxDate });
    setTotalMessages(count);

    if (viewFromOldest && range.minDate) {
      isJumpedRef.current = true;
      // Load a large window from the oldest date
      const oldestMsgs = await getMessagesAroundDate(chatId, range.minDate, JUMP_WINDOW);
      setData(buildListData(oldestMsgs));
      // Calculate DESC offset: we loaded the oldest N messages
      const descOffset = Math.max(0, count - oldestMsgs.length);
      offsetRef.current = descOffset + oldestMsgs.length;
      setHasMore(offsetRef.current < count);
      setShowJumpToLatest(true);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd?.({ animated: false });
      }, 100);
    } else {
      // Default: newest first (inverted list, DESC order)
      const items = buildListData(msgs);
      setData(items);
      setHasMore(msgs.length === PAGE_SIZE);
      offsetRef.current = msgs.length;
      // Track the date of the last (oldest) message for page boundary dedup
      if (msgs.length > 0) {
        lastLoadedDateRef.current = new Date(msgs[msgs.length - 1].date).toDateString();
      }
    }
    } catch (err) {
      console.error('[ChatView] Failed to load:', err);
      if (mountedRef.current) {
        Alert.alert('Error', 'Failed to load chat');
        navigation.goBack();
      }
    }
  }, [chatId, viewFromOldest]);

  useFocusEffect(
    useCallback(() => {
      if (!isSearching) loadInitial();
    }, [loadInitial, isSearching])
  );

  // Cleanup timers and mounted ref on unmount
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (floatingDateTimerRef.current) clearTimeout(floatingDateTimerRef.current);
    };
  }, []);

  React.useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => setViewFromOldest(v => !v)}
            style={{ marginRight: 4, padding: 4 }}
          >
            <Ionicons name={viewFromOldest ? 'arrow-down' : 'arrow-up'} size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowDatePicker(true)} style={{ marginRight: 4, padding: 4 }}>
            <Ionicons name="calendar-outline" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setSearchVisible(v => !v)} style={{ marginRight: 4, padding: 4 }}>
            <Ionicons name="search" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('MediaGallery', { chatId })} style={{ marginRight: 4, padding: 4 }}>
            <Ionicons name="images-outline" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('ChatStats', { chatId })} style={{ marginRight: 8, padding: 4 }}>
            <Ionicons name="stats-chart-outline" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, viewFromOldest]);

  async function loadMore() {
    if (loadingMore || !hasMore || isSearching) return;
    setLoadingMore(true);
    const msgs = await getMessagesPaginated(chatId, PAGE_SIZE, offsetRef.current);
    if (msgs.length < PAGE_SIZE) setHasMore(false);
    if (msgs.length > 0) {
      // Pass the last loaded date to avoid duplicate date separators at page boundary
      const newItems = buildListData(msgs, lastLoadedDateRef.current);
      lastLoadedDateRef.current = new Date(msgs[msgs.length - 1].date).toDateString();
      setData(prev => [...prev, ...newItems]);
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
      if (!mountedRef.current) return;
      setData(buildListData(results.reverse()));
      setHasMore(false);
    }, 300);
  }

  async function jumpToDate(event, selectedDate) {
    setShowDatePicker(false);
    if (!selectedDate) return;

    // Convert local midnight to UTC ISO string so it matches stored dates
    const targetDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate()).toISOString();

    const [msgs, countAfter] = await Promise.all([
      getMessagesAroundDate(chatId, targetDate, JUMP_WINDOW),
      getMessageOffsetForDate(chatId, targetDate),
    ]);
    if (msgs.length > 0) {
      isJumpedRef.current = true;
      setIsSearching(false);
      setSearchQuery('');
      setData(buildListData(msgs));
      // DESC offset: skip (total - countAfter) newest, then we loaded msgs.length
      const descOffset = Math.max(0, totalMessages - countAfter);
      offsetRef.current = descOffset + msgs.length;
      setHasMore(offsetRef.current < totalMessages);
      setShowJumpToLatest(true);
      // Scroll to end (bottom of inverted list = oldest loaded = the target date)
      setTimeout(() => {
        flatListRef.current?.scrollToEnd?.({ animated: false });
      }, 100);
    }
  }

  async function handleJumpToLatest() {
    if (loadingMore) return;
    setLoadingMore(true);
    setViewFromOldest(false);
    isJumpedRef.current = false;
    setShowJumpToLatest(false);
    const msgs = await getMessagesPaginated(chatId, PAGE_SIZE, 0);
    setData(buildListData(msgs));
    setHasMore(msgs.length === PAGE_SIZE);
    offsetRef.current = msgs.length;
    setLoadingMore(false);
  }

  // Fast scroll scrubber
  const scrubberPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => setScrubberVisible(true),
      onPanResponderMove: (_, gestureState) => {
        const listHeight = listHeightRef.current;
        const contentHeight = contentHeightRef.current;
        if (contentHeight <= listHeight) return;

        // Calculate scroll fraction from touch position
        const fraction = Math.max(0, Math.min(1, gestureState.moveY / listHeight));
        const scrollOffset = fraction * (contentHeight - listHeight);
        flatListRef.current?.scrollToOffset({ offset: scrollOffset, animated: false });

        // Update label — estimate which date we're near
        if (dateRange.min && dateRange.max) {
          const minT = new Date(dateRange.min).getTime();
          const maxT = new Date(dateRange.max).getTime();
          // Inverted list: top = newest, bottom = oldest, so invert fraction
          const dateT = maxT - fraction * (maxT - minT);
          const d = new Date(dateT);
          setScrubberLabel(d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }));
        }
      },
      onPanResponderRelease: () => {
        setTimeout(() => setScrubberVisible(false), 1500);
      },
    })
  ).current;

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;
  const floatingDateTimerRef = useRef(null);

  const onViewableItemsChanged = useCallback(({ viewableItems }) => {
    if (!viewableItems || viewableItems.length === 0) return;
    // In inverted list, "first" visible is at the bottom. Find the last visible (topmost on screen).
    const topItem = viewableItems[viewableItems.length - 1];
    if (topItem?.item?.date) {
      const newDate = topItem.item.date;
      // Only update state if the date actually changed, and throttle it
      if (floatingDateRef.current !== newDate) {
        floatingDateRef.current = newDate;
        if (floatingDateTimerRef.current) return; // already scheduled
        floatingDateTimerRef.current = setTimeout(() => {
          floatingDateTimerRef.current = null;
          setFloatingDate(floatingDateRef.current);
        }, 150);
      }
    }
  }, []);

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
            isGroup={isGroup}
          />
        );
      default:
        return null;
    }
  }, [isGroup]);

  const ListFooter = useMemo(() => (
    loadingMore ? (
      <View style={{ padding: 16, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={colors.headerDark} />
      </View>
    ) : null
  ), [loadingMore, colors]);

  const styles = useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.chatBackground },
    list: { flex: 1 },
    listContent: { paddingVertical: 8 },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.listBackground,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.listDivider,
      gap: 8,
    },
    searchInput: { flex: 1, fontSize: 15, color: colors.textPrimary, padding: 0 },
    floatingDate: {
      position: 'absolute',
      top: 8,
      alignSelf: 'center',
      backgroundColor: colors.bubbleSystem,
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 8,
      zIndex: 10,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.15,
      shadowRadius: 2,
    },
    floatingDateText: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    scrubberTrack: {
      position: 'absolute',
      right: 0,
      top: 0,
      bottom: 0,
      width: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scrubberThumb: {
      width: 4,
      height: '100%',
      backgroundColor: 'transparent',
    },
    scrubberLabel: {
      position: 'absolute',
      right: 32,
      top: '45%',
      backgroundColor: colors.headerDark,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      elevation: 4,
    },
    scrubberLabelText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '600',
    },
    jumpToLatest: {
      position: 'absolute',
      bottom: 16,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.headerDark,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      elevation: 4,
      gap: 6,
    },
    jumpToLatestText: {
      color: '#fff',
      fontSize: 13,
      fontWeight: '600',
    },
  }), [colors]);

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
      {floatingDate && (
        <TouchableOpacity style={styles.floatingDate} onPress={() => setShowDatePicker(true)} activeOpacity={0.7}>
          <Text style={styles.floatingDateText}>
            {new Date(floatingDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
          </Text>
        </TouchableOpacity>
      )}
      {showDatePicker && (
        <DateTimePicker
          value={floatingDate ? new Date(floatingDate) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={jumpToDate}
          minimumDate={dateRange.min ? new Date(dateRange.min) : undefined}
          maximumDate={dateRange.max ? new Date(dateRange.max) : undefined}
        />
      )}
      <View style={{ flex: 1 }}>
        <FlatList
          ref={flatListRef}
          data={data}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          renderItem={renderItem}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          initialNumToRender={30}
          maxToRenderPerBatch={20}
          windowSize={11}
          inverted
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={ListFooter}
          removeClippedSubviews={false}
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          onLayout={(e) => { listHeightRef.current = e.nativeEvent.layout.height; }}
          onContentSizeChange={(w, h) => { contentHeightRef.current = h; }}
        />
        {/* Fast scroll track */}
        <View style={styles.scrubberTrack} {...scrubberPanResponder.panHandlers}>
          <View style={styles.scrubberThumb} />
        </View>
        {scrubberVisible && scrubberLabel ? (
          <View style={styles.scrubberLabel}>
            <Text style={styles.scrubberLabelText}>{scrubberLabel}</Text>
          </View>
        ) : null}
        {showJumpToLatest && (
          <TouchableOpacity style={styles.jumpToLatest} onPress={handleJumpToLatest} activeOpacity={0.8}>
            <Ionicons name="chevron-down" size={16} color="#fff" />
            <Text style={styles.jumpToLatestText}>Jump to latest</Text>
          </TouchableOpacity>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
