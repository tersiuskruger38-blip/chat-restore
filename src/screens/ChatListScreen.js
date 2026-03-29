import React, { useState, useCallback, useMemo } from 'react';
import { View, FlatList, Text, TouchableOpacity, Alert, StyleSheet, ActivityIndicator, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ChatListItem from '../components/ChatListItem';
import { getAllChats, deleteChat, getMediaMessages, vacuumDatabase } from '../database/db';
import { saveMediaToGallery } from '../utils/galleryExport';
import { useTheme } from '../ThemeContext';

export default function ChatListScreen({ navigation }) {
  const { colors, isDark, toggleTheme, fontSize, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const [chats, setChats] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(null); // { current, total, chatName }

  React.useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {exporting ? (
            <ActivityIndicator color="#fff" style={{ marginRight: 16 }} />
          ) : chats.length > 0 ? (
            <TouchableOpacity onPress={handleSaveAllToGallery} style={{ marginRight: 16 }}>
              <Ionicons name="images-outline" size={22} color="#fff" />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={toggleTheme} style={{ marginRight: 16 }}>
            <Ionicons name={isDark ? 'sunny' : 'moon'} size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('About')} style={{ marginRight: 8 }}>
            <Ionicons name="information-circle-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, isDark, toggleTheme, exporting, chats.length]);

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

  async function handleSaveAllToGallery() {
    if (chats.length === 0) return;
    setExporting(true);
    setExportProgress({ current: 0, total: 0, chatName: 'Counting...' });
    let totalSaved = 0, totalFailed = 0, totalSkipped = 0;
    try {
      for (const chat of chats) {
        const media = await getMediaMessages(chat.id);
        if (media.length === 0) continue;
        setExportProgress({ current: 0, total: media.length, chatName: chat.contact_name });
        const mapped = media.map(m => ({ mediaPath: m.media_path, mediaType: m.media_type }));
        const result = await saveMediaToGallery(mapped, chat.contact_name, ({ current, total }) => {
          setExportProgress({ current, total, chatName: chat.contact_name });
        });
        totalSaved += result.saved;
        totalFailed += result.failed;
        totalSkipped += result.skipped || 0;
      }
      Alert.alert(
        'Done',
        `Saved ${totalSaved} file(s) to gallery.` +
          (totalSkipped > 0 ? `\n${totalSkipped} already existed.` : '') +
          (totalFailed > 0 ? `\n${totalFailed} file(s) failed.` : '')
      );
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save to gallery');
    }
    setExporting(false);
    setExportProgress(null);
  }

  async function handleSaveToGallery(chat) {
    try {
      const media = await getMediaMessages(chat.id);
      if (media.length === 0) {
        Alert.alert('No Photos', 'This chat has no images or videos to save.');
        return;
      }
      setExporting(true);
      setExportProgress({ current: 0, total: media.length, chatName: chat.contact_name });
      const mapped = media.map(m => ({ mediaPath: m.media_path, mediaType: m.media_type }));
      const result = await saveMediaToGallery(mapped, chat.contact_name, ({ current, total }) => {
        setExportProgress({ current, total, chatName: chat.contact_name });
      });
      Alert.alert(
        'Done',
        `Saved ${result.saved} file(s) to gallery.` +
          (result.skipped > 0 ? `\n${result.skipped} already existed.` : '') +
          (result.failed > 0 ? `\n${result.failed} file(s) failed.` : '')
      );
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save to gallery');
    }
    setExporting(false);
    setExportProgress(null);
  }

  function handleLongPress(chat) {
    Alert.alert(
      chat.contact_name,
      'What would you like to do?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save Photos to Gallery',
          onPress: () => handleSaveToGallery(chat),
        },
        {
          text: 'Delete Chat',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteChat(chat.id);
              vacuumDatabase().catch(() => {}); // non-blocking cleanup
              loadChats();
            } catch (err) {
              Alert.alert('Error', 'Failed to delete chat');
            }
          },
        },
      ]
    );
  }

  const styles = useMemo(() => StyleSheet.create({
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
    progressModal: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressCard: {
      backgroundColor: colors.listBackground,
      borderRadius: 16,
      padding: 24,
      width: '80%',
      alignItems: 'center',
    },
    progressTitle: { fontSize: 16, fontWeight: '600', color: colors.textPrimary, marginTop: 12 },
    progressSub: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
    progressBarBg: { width: '100%', height: 6, backgroundColor: colors.listDivider, borderRadius: 3, marginTop: 16, overflow: 'hidden' },
    progressBarFill: { height: '100%', backgroundColor: colors.accent, borderRadius: 3 },
    progressPct: { fontSize: 13, color: colors.textSecondary, marginTop: 8 },
  }), [colors]);

  if (chats.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="chatbubble-ellipses-outline" size={64} color={colors.textSecondary} />
        <Text style={styles.emptyTitle}>No chats yet</Text>
        <Text style={styles.emptyText}>Import a chat export to get started</Text>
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
        style={[styles.fab, { bottom: 20 + insets.bottom }]}
        onPress={() => navigation.navigate('Import')}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>
      <Modal visible={exportProgress !== null} transparent animationType="fade">
        <View style={styles.progressModal}>
          <View style={styles.progressCard}>
            <ActivityIndicator size="large" color={colors.headerDark} />
            <Text style={styles.progressTitle}>Saving to Gallery</Text>
            <Text style={styles.progressSub} numberOfLines={1}>{exportProgress?.chatName}</Text>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, {
                width: exportProgress?.total > 0
                  ? `${Math.round((exportProgress.current / exportProgress.total) * 100)}%`
                  : '0%'
              }]} />
            </View>
            <Text style={styles.progressPct}>
              {exportProgress?.current || 0} / {exportProgress?.total || 0}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}
